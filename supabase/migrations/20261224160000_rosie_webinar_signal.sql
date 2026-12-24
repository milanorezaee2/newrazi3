-- ─────────────────────────────────────────────────────────────────────────────
-- 2026-12-24 — اتاق زندهٔ وبینار روی Supabase (جایگزین api/lib/routes/webinar_routes.php)
--
-- یک تابع، همهٔ عملیات اتاق را انجام می‌دهد؛ همان قرارداد قبلی REST را دارد:
--   p_role: 'event' | 'viewer' | 'broadcaster' | 'ice'     (خواندن)
--   p_type: register | join | answer | ice-viewer | chat | qa |
--           start | end | offer | ice-broadcaster | qa-answer  (نوشتن)
-- خروجی همیشه یک شیء JSON با کلید ok است، مثل قبل.
-- وضعیت اتاق در جدول rosie_webinar_rooms نگهداری می‌شود.
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function public.rosie_webinar_event(p_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select item from public.rosie_content c
  cross join lateral jsonb_array_elements(coalesce(c.state_json->'education','[]'::jsonb)) item
  where c.id='site' and item->>'slug'=p_slug and item->>'type' in ('workshop','webinar')
    and jsonb_typeof(item->'liveEvent')='object' limit 1;
$$;

create or replace function public.rosie_webinar_save(p_slug text, p_room jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.rosie_webinar_rooms (slug, data, updated_at)
  values (p_slug, p_room, pg_catalog.now())
  on conflict (slug) do update set data = excluded.data, updated_at = excluded.updated_at;
$$;

create or replace function public.rosie_webinar_signal(p_slug text, p_role text default null, p_type text default null, p_payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_item jsonb; v_cfg jsonb; v_room jsonb; v_admin boolean := public.is_rosie_admin();
  v_vid text := nullif(trim(coalesce(p_payload->>'viewerId','')),'');
  v_att jsonb; v_viewers jsonb; v_state jsonb; v_cursor jsonb; v_out jsonb := '[]'::jsonb;
  v_list jsonb; v_key text; v_status text; v_free boolean; v_granted boolean; v_max int;
  v_name text; v_email text; v_text text; v_sdp jsonb; v_cand jsonb;
  v_now bigint := (extract(epoch from clock_timestamp())*1000)::bigint;
begin
  select public.rosie_webinar_event(p_slug) into v_item;
  v_cfg := coalesce(v_item->'liveEvent','{}'::jsonb);

  if p_role='event' then
    if v_item is null then return jsonb_build_object('ok',false,'error','event_not_found'); end if;
    select coalesce(data->>'status','') into v_status from public.rosie_webinar_rooms where slug=p_slug;
    return jsonb_build_object('ok',true,'status', case
      when coalesce(v_status,'')='ended' or v_cfg->>'status' in ('ended','cancelled') then 'ended'
      when coalesce(v_status,'')='live' or v_cfg->>'status'='live' then 'live'
      else 'scheduled' end);
  end if;

  if p_role='ice' then
    if coalesce(p_payload->>'client','')='broadcaster' and not v_admin then
      return jsonb_build_object('ok',false,'error','unauthorized'); end if;
    return jsonb_build_object('ok',true,'iceServers',jsonb_build_array(
      jsonb_build_object('urls','stun:stun.l.google.com:19302'),
      jsonb_build_object('urls','stun:stun1.l.google.com:19302')),'turnConfigured',false);
  end if;

  if v_item is null then return jsonb_build_object('ok',false,'error','event_not_found'); end if;

  select data into v_room from public.rosie_webinar_rooms where slug=p_slug for update;
  if v_room is null then
    v_room := jsonb_build_object('offers','{}'::jsonb,'broadcasterIce','{}'::jsonb,'viewers','{}'::jsonb,
      'broadcasterCursor','{}'::jsonb,'chat','[]'::jsonb,'qa','[]'::jsonb,'attendees','{}'::jsonb,
      'status', case when v_cfg->>'status'='live' then 'live' else 'scheduled' end);
  end if;
  v_status := case
    when v_room->>'status'='ended' or v_cfg->>'status' in ('ended','cancelled') then 'ended'
    when v_room->>'status'='live' or v_cfg->>'status'='live' then 'live' else 'scheduled' end;

  if p_role='viewer' then
    v_att := coalesce(v_room->'attendees','{}'::jsonb);
    if v_vid is null or not (v_att ? v_vid) then return jsonb_build_object('ok',false,'error','attendee_required'); end if;
    v_room := jsonb_set(v_room,'{attendees}', jsonb_set(v_att, array[v_vid], v_att->v_vid || jsonb_build_object('lastSeen',v_now), true));
    perform public.rosie_webinar_save(p_slug, v_room);
    return jsonb_build_object('status',v_status,
      'offer', case when v_status='ended' then null else v_room->'offers'->v_vid end,
      'broadcasterIce', case when v_status='ended' then '[]'::jsonb else coalesce(v_room->'broadcasterIce'->v_vid,'[]'::jsonb) end,
      'reservationCount',(select count(*) from public.rosie_reservations r where r.event_slug=p_slug and coalesce(r.status,'')<>'cancelled'),
      'chat', case when coalesce((v_cfg->'webinarStream'->>'chatEnabled')::boolean,true) then coalesce(v_room->'chat','[]'::jsonb) else '[]'::jsonb end,
      'qa', case when coalesce((v_cfg->'webinarStream'->>'qaEnabled')::boolean,true) then coalesce(v_room->'qa','[]'::jsonb) else '[]'::jsonb end);
  end if;

  if p_role='broadcaster' then
    if not v_admin then return jsonb_build_object('ok',false,'error','unauthorized'); end if;
    v_viewers := coalesce(v_room->'viewers','{}'::jsonb);
    v_cursor := coalesce(v_room->'broadcasterCursor','{}'::jsonb);
    for v_key in select jsonb_object_keys(v_viewers) loop
      v_state := v_viewers->v_key;
      v_list := coalesce(v_state->'iceCandidates','[]'::jsonb);
      v_out := v_out || jsonb_build_array(jsonb_build_object(
        'viewerId', v_key, 'answer', v_state->'answer',
        'newIce', coalesce((select jsonb_agg(t.elem) from jsonb_array_elements(v_list) with ordinality t(elem,ord) where t.ord > coalesce((v_cursor->>v_key)::int,0)), '[]'::jsonb)));
      v_cursor := jsonb_set(v_cursor, array[v_key], to_jsonb(jsonb_array_length(v_list)), true);
    end loop;
    v_room := jsonb_set(v_room,'{broadcasterCursor}',v_cursor);
    perform public.rosie_webinar_save(p_slug, v_room);
    return jsonb_build_object('viewers',v_out,
      'attendees', coalesce((select jsonb_agg(value) from jsonb_each(coalesce(v_room->'attendees','{}'::jsonb))),'[]'::jsonb),
      'status', v_status, 'chat', coalesce(v_room->'chat','[]'::jsonb), 'qa', coalesce(v_room->'qa','[]'::jsonb));
  end if;

  if p_type is null then return jsonb_build_object('ok',false,'error','unknown_type'); end if;

  if p_type in ('start','end','offer','ice-broadcaster') then
    if not v_admin then return jsonb_build_object('ok',false,'error','unauthorized'); end if;
    if p_type='start' then
      perform public.rosie_webinar_save(p_slug, jsonb_set(v_room,'{status}','"live"'::jsonb));
      return jsonb_build_object('ok',true);
    end if;
    if p_type='end' then
      perform public.rosie_webinar_save(p_slug, jsonb_set(v_room,'{status}','"ended"'::jsonb));
      return jsonb_build_object('ok',true);
    end if;
    if v_vid is null then return jsonb_build_object('ok',false,'error','invalid_viewer_id'); end if;
    v_att := coalesce(v_room->'attendees','{}'::jsonb);
    if not (v_att ? v_vid) then return jsonb_build_object('ok',false,'error','attendee_required'); end if;
    if (v_room->>'status') is distinct from 'live' then return jsonb_build_object('ok',false,'error','broadcast_not_live'); end if;
    if p_type='offer' then
      v_sdp := p_payload->'sdp';
      if v_sdp is null or (v_sdp->>'type') is distinct from 'offer' then return jsonb_build_object('ok',false,'error','invalid_offer'); end if;
      v_room := jsonb_set(v_room, array['offers',v_vid], v_sdp, true);
      v_room := jsonb_set(v_room, array['broadcasterIce',v_vid], coalesce(v_room->'broadcasterIce'->v_vid,'[]'::jsonb), true);
      perform public.rosie_webinar_save(p_slug, v_room);
      return jsonb_build_object('ok',true);
    end if;
    v_cand := p_payload->'candidate';
    if v_cand is null or (v_cand->>'candidate') is null then return jsonb_build_object('ok',false,'error','invalid_candidate'); end if;
    v_list := coalesce(v_room->'broadcasterIce'->v_vid,'[]'::jsonb) || jsonb_build_array(v_cand);
    perform public.rosie_webinar_save(p_slug, jsonb_set(v_room, array['broadcasterIce',v_vid], v_list, true));
    return jsonb_build_object('ok',true);
  end if;

  if p_type='qa-answer' then
    if not v_admin then return jsonb_build_object('ok',false,'error','unauthorized'); end if;
    v_list := coalesce((select jsonb_agg(case when e->>'id'=p_payload->>'questionId' then e || jsonb_build_object('answered',true) else e end)
      from jsonb_array_elements(coalesce(v_room->'qa','[]'::jsonb)) e),'[]'::jsonb);
    perform public.rosie_webinar_save(p_slug, jsonb_set(v_room,'{qa}',v_list));
    return jsonb_build_object('ok',true);
  end if;

  if p_type not in ('register','join','answer','ice-viewer','chat','qa') then
    return jsonb_build_object('ok',false,'error','unknown_type'); end if;

  if p_type='register' then
    v_name := trim(coalesce(p_payload->>'name',''));
    v_email := lower(trim(coalesce(p_payload->>'email','')));
    if length(v_name) < 2 or v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then return jsonb_build_object('ok',false,'error','invalid_attendee'); end if;
    if v_status='ended' then return jsonb_build_object('ok',false,'error','event_closed'); end if;
    if not coalesce((v_cfg->>'isOnline')::boolean,false) then return jsonb_build_object('ok',false,'error','event_not_online'); end if;
    v_free := coalesce((v_item->'price'->>'fa')::numeric,0) <= 0 and coalesce((v_item->'price'->>'en')::numeric,0) <= 0;
    v_granted := v_free or exists (
      select 1 from public.rosie_reservations r
      where r.event_slug=p_slug and coalesce(r.status,'')<>'cancelled' and r.access_granted=true
        and ((r.user_id is not null and r.user_id=auth.uid())
          or (lower(coalesce(r.email,'')) = lower(coalesce(auth.jwt()->>'email', v_email)))));
    if not v_granted then
      return jsonb_build_object('ok',false,'error', case when auth.uid() is null then 'sign_in_required' else 'payment_pending' end);
    end if;
    if v_vid is null then return jsonb_build_object('ok',false,'error','invalid_viewer_id'); end if;
    v_att := coalesce(v_room->'attendees','{}'::jsonb);
    v_max := coalesce((v_cfg->'webinarStream'->>'maxViewers')::int,0);
    if v_max > 0 and (select count(*) from jsonb_object_keys(v_att)) >= v_max and not (v_att ? v_vid) then
      return jsonb_build_object('ok',false,'error','viewer_limit'); end if;
    if not exists (select 1 from public.rosie_reservations r where r.event_slug=p_slug and lower(coalesce(r.email,''))=v_email and coalesce(r.status,'')<>'cancelled') then
      insert into public.rosie_reservations (id,event_slug,event_type,event_title,starts_at,user_id,name,email,status,payment_required,access_granted,source,created_at)
      values ('rsv-live-'||substr(md5(random()::text||clock_timestamp()::text),1,12), p_slug, coalesce(v_item->>'type','webinar'),
        coalesce(v_item->'title','{}'::jsonb), coalesce(v_cfg->>'startsAt', now()::text), auth.uid(), v_name, v_email,
        'reserved', not v_free, true, 'live', now());
    end if;
    v_att := jsonb_set(v_att, array[v_vid], jsonb_build_object('viewerId',v_vid,'name',v_name,'email',v_email,'joinedAt',now(),'lastSeen',v_now), true);
    perform public.rosie_webinar_save(p_slug, jsonb_set(v_room,'{attendees}',v_att));
    return jsonb_build_object('ok',true);
  end if;

  if v_vid is null then return jsonb_build_object('ok',false,'error','invalid_viewer_id'); end if;
  v_att := coalesce(v_room->'attendees','{}'::jsonb);
  if not (v_att ? v_vid) then return jsonb_build_object('ok',false,'error','attendee_required'); end if;
  if v_room->>'status'='ended' then return jsonb_build_object('ok',false,'error','event_closed'); end if;
  v_viewers := coalesce(v_room->'viewers','{}'::jsonb);
  v_state := coalesce(v_viewers->v_vid, jsonb_build_object('answer',null,'iceCandidates','[]'::jsonb));

  if p_type='join' then
    perform public.rosie_webinar_save(p_slug, jsonb_set(v_room, array['viewers',v_vid],
      v_state || jsonb_build_object('iceCandidates','[]'::jsonb,'lastSeen',v_now), true));
    return jsonb_build_object('ok',true);
  end if;
  if p_type='answer' then
    if not (v_viewers ? v_vid) then return jsonb_build_object('ok',false,'error','join_required'); end if;
    v_sdp := coalesce(p_payload->'answer', p_payload->'sdp');
    if v_sdp is null or (v_sdp->>'type') is distinct from 'answer' then return jsonb_build_object('ok',false,'error','invalid_answer'); end if;
    perform public.rosie_webinar_save(p_slug, jsonb_set(v_room, array['viewers',v_vid],
      v_state || jsonb_build_object('answer',v_sdp,'lastSeen',v_now), true));
    return jsonb_build_object('ok',true);
  end if;
  if p_type='ice-viewer' then
    if not (v_viewers ? v_vid) then return jsonb_build_object('ok',false,'error','join_required'); end if;
    v_cand := p_payload->'candidate';
    if v_cand is null or (v_cand->>'candidate') is null then return jsonb_build_object('ok',false,'error','invalid_candidate'); end if;
    v_list := coalesce(v_state->'iceCandidates','[]'::jsonb) || jsonb_build_array(v_cand);
    perform public.rosie_webinar_save(p_slug, jsonb_set(v_room, array['viewers',v_vid],
      v_state || jsonb_build_object('iceCandidates',v_list,'lastSeen',v_now), true));
    return jsonb_build_object('ok',true);
  end if;
  if p_type='chat' then
    if coalesce((v_cfg->'webinarStream'->>'chatEnabled')::boolean,true) is false then return jsonb_build_object('ok',false,'error','chat_disabled'); end if;
    v_text := trim(coalesce(p_payload->>'text', p_payload->>'message',''));
    if v_text='' then return jsonb_build_object('ok',false,'error','empty_message'); end if;
    v_list := coalesce(v_room->'chat','[]'::jsonb) || jsonb_build_array(jsonb_build_object(
      'id','c-'||substr(md5(random()::text),1,8),'viewerId',v_vid,'name',coalesce(v_att->v_vid->>'name',''),
      'text',left(v_text,300),'ts',v_now));
    perform public.rosie_webinar_save(p_slug, jsonb_set(v_room,'{chat}',v_list));
    return jsonb_build_object('ok',true);
  end if;

  if coalesce((v_cfg->'webinarStream'->>'qaEnabled')::boolean,true) is false then return jsonb_build_object('ok',false,'error','qa_disabled'); end if;
  v_text := trim(coalesce(p_payload->>'question', p_payload->>'text',''));
  if v_text='' then return jsonb_build_object('ok',false,'error','empty_question'); end if;
  v_list := coalesce(v_room->'qa','[]'::jsonb) || jsonb_build_array(jsonb_build_object(
    'id','q-'||substr(md5(random()::text),1,16),'viewerId',v_vid,'name',coalesce(v_att->v_vid->>'name',''),
    'question',left(v_text,500),'answered',false,'ts',v_now));
  perform public.rosie_webinar_save(p_slug, jsonb_set(v_room,'{qa}',v_list));
  return jsonb_build_object('ok',true);
end;
$$;

grant execute on function public.rosie_webinar_signal(text, text, text, jsonb) to anon, authenticated;

-- لینک جلسهٔ خارجی (Google Meet و مانند آن) فقط برای کسی که رزرو تأییدشده دارد.
create or replace function public.rosie_webinar_join_url(p_slug text)
returns text language plpgsql stable security definer set search_path='' as $$
declare
  v_item jsonb; v_link text; v_ok boolean;
begin
  select item into v_item from public.rosie_admin_state s
  cross join lateral jsonb_array_elements(coalesce(s.state_json->'data'->'education','[]'::jsonb)) item
  where s.state_key='content' and item->>'slug'=p_slug limit 1;
  if v_item is null then return null; end if;
  if (v_item->'liveEvent'->'webinarStream'->>'source') is distinct from 'external' then return null; end if;
  v_link := v_item->'liveEvent'->>'meetLink';
  if v_link is null or lower(v_link) not like 'https://%' then return null; end if;
  v_ok := public.is_rosie_admin() or exists (
    select 1 from public.rosie_reservations r
     where r.event_slug=p_slug and coalesce(r.status,'')<>'cancelled' and r.access_granted=true
       and (r.user_id = auth.uid() or lower(coalesce(r.email,'')) = lower(coalesce(auth.jwt()->>'email',''))));
  if not v_ok then return null; end if;
  return v_link;
end;
$$;

grant execute on function public.rosie_webinar_join_url(text) to anon, authenticated;

-- باکت خصوصی کتاب‌ها: خواندن برای کتاب رایگان یا رزرو تأییدشده
drop policy if exists rosie_private_library_read on storage.objects;
create policy rosie_private_library_read on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'rosie-private' and name like 'library/%' and exists (
      select 1 from public.rosie_content c
      cross join lateral jsonb_array_elements(coalesce(c.state_json->'library','[]'::jsonb)) b
      where c.id = 'site'
        and (b->>'id') = split_part(objects.name,'/',2)
        and (
          coalesce(nullif(b->'price'->>'fa','')::numeric,0) = 0
          or public.is_rosie_admin()
          or exists (
            select 1 from public.rosie_reservations r
             where r.user_id = auth.uid() and r.event_slug = (b->>'slug')
               and r.status <> 'cancelled' and r.access_granted = true)
        )
    )
  );
