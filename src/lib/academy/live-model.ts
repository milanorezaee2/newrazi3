import { effectiveLiveStatus, hasGrantedReservation, isFreePrice, safeExternalHttpsUrl } from "@/lib/academy-live";
import type { AcademyReservation, EducationItem } from "@/lib/types";
import type { Locale } from "@/lib/i18n/types";
import type { SessionUser } from "@/lib/session";
import { supabaseConfigured } from "@/lib/supabase/client";
import { t } from "@/lib/utils";

export type AcademyLiveModel =
  | { kind: "notice"; locale: Locale; title: string; message: string; slug: string; showLogin?: boolean }
  | {
      kind: "viewer";
      locale: Locale;
      viewer: {
        slug: string;
        title: string;
        image: string;
        hostName: string;
        startsAt: string;
        durationMin: number;
        capacity: number;
        registeredCount: number;
        eventStatus: "scheduled" | "live" | "ended" | "cancelled";
        chatEnabled: boolean;
        qaEnabled: boolean;
        requiresAccount: boolean;
        prefillName: string;
        prefillEmail: string;
        hlsUrl?: string;
      };
    };

/** Resolve the exact current access gate before any live-viewer component is mounted. */
export function createAcademyLiveModel({ locale, item, reservations, session }: {
  locale: Locale;
  item: EducationItem;
  reservations: AcademyReservation[];
  session: SessionUser | null;
}): AcademyLiveModel {
  const slug = item.slug;
  const title = t(item.title, locale);
  const notice = (message: string, showLogin = false): AcademyLiveModel => ({
    kind: "notice", locale, title, message, slug, ...(showLogin ? { showLogin } : {}),
  });
  const event = item.liveEvent;
  if (!event) {
    return notice(locale === "fa" ? "تنظیمات این رویداد هنوز کامل نشده است." : "This event has not been configured for online access yet.");
  }

  const eventStatus = effectiveLiveStatus(event) ?? "ended";
  if (eventStatus === "ended" || eventStatus === "cancelled") {
    return notice(eventStatus === "cancelled"
      ? locale === "fa" ? "این رویداد لغو شده است." : "This event has been cancelled."
      : locale === "fa" ? "این رویداد به پایان رسیده است؛ ورود زنده دیگر فعال نیست." : "This event has ended; live access is closed.");
  }

  const paid = !isFreePrice(item.price);
  if (paid && !hasGrantedReservation(reservations, slug, session)) {
    return notice(locale === "fa"
      ? "این رویداد پولی است. لینک ورود پس از ثبت‌نام و تأیید پرداخت در پنل آکادمی فعال می‌شود. برای دسترسی، با همان ایمیل ثبت‌نام وارد حساب خود شوید."
      : "This is a paid event. Join access is enabled after enrolment and payment approval in the academy panel. Sign in with the same email used to register.", true);
  }

  if (!event.isOnline) {
    return notice(locale === "fa" ? "این رویداد حضوری است و پخش آنلاین برای آن فعال نشده است." : "This event is in person; online streaming is not enabled.");
  }

  const stream = event.webinarStream;
  let hlsUrl: string | undefined;
  if (stream?.source === "external" && item.type === "webinar") {
    if (!safeExternalHttpsUrl(stream.hlsUrl)) {
      return notice(locale === "fa"
        ? "آدرس پخش HLS معتبر پیکربندی نشده است. از مدیر آکادمی بخواهید تنظیمات پخش را کامل کند."
        : "A valid external HLS playback URL is not configured yet. Ask the academy admin to finish the stream settings.");
    }
    /*
     * With the PHP backend the raw URL never reaches the browser: playback goes
     * through the entitlement-checked API. On the static (Supabase) build there
     * is no such proxy, so the signed HLS URL is used directly — the paid-event
     * gate above already decided who may watch.
     */
    const direct = safeExternalHttpsUrl(stream.hlsUrl);
    hlsUrl = supabaseConfigured
      ? direct?.href ?? `/api/webinar/${encodeURIComponent(slug)}/stream`
      : `/api/webinar/${encodeURIComponent(slug)}/stream`;
  } else if (stream?.source === "external" && item.type === "workshop" && !safeExternalHttpsUrl(event.meetLink)) {
    return notice(locale === "fa"
      ? "لینک جلسه خارجی هنوز به‌درستی تنظیم نشده است."
      : "The external meeting link has not been configured correctly.");
  }

  const registeredCount = reservations.filter((reservation) => reservation.eventSlug === slug && reservation.status !== "cancelled").length;
  const hostName = event.hostNameCustom && event.hostName
    ? t(event.hostName, locale)
    : locale === "fa" ? "راضیه خیری پور" : "Razieh Khairipour";

  return {
    kind: "viewer",
    locale,
    viewer: {
      slug,
      title,
      image: item.image,
      hostName,
      startsAt: event.startsAt,
      durationMin: event.durationMin,
      capacity: event.capacity,
      registeredCount,
      eventStatus,
      chatEnabled: stream?.chatEnabled ?? true,
      qaEnabled: stream?.qaEnabled ?? true,
      requiresAccount: paid,
      prefillName: session?.name ?? "",
      prefillEmail: session?.email ?? "",
      ...(hlsUrl ? { hlsUrl } : {}),
    },
  };
}
