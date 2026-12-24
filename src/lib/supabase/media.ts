/**
 * ── آپلود رسانه روی Supabase Storage ────────────────────────────────────────
 * جایگزین POST /api/admin/upload و /api/admin/academy/upload-video
 * باکت عمومی: rosie-media (فقط ادمین می‌تواند بنویسد)
 */
import { MEDIA_BUCKET, supabase } from "./client";

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/webm": "webm",
};

export async function uploadMedia(
  file: File,
  kind: "image" | "video" = "image",
): Promise<{ ok: boolean; url?: string; error?: string }> {
  if (!supabase) return { ok: false, error: "storage_error" };

  const ext = EXT[file.type];
  if (!ext) return { ok: false, error: kind === "video" ? "unsupported_video_type" : "unsupported_type" };

  const { data: session } = await supabase.auth.getUser();
  if (!session?.user) return { ok: false, error: "unauthorized" };

  const path = `${kind}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, file, {
    cacheControl: "31536000",
    contentType: file.type,
    upsert: false,
  });
  if (error) {
    if (/exceeded|too large|maximum/i.test(error.message)) return { ok: false, error: "file_too_large" };
    return { ok: false, error: "storage_error" };
  }

  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  if (!data?.publicUrl) return { ok: false, error: "storage_error" };
  return { ok: true, url: data.publicUrl };
}

/** فهرست تصاویر آپلودشده — جایگزین GET /api/admin/media-library */
export async function listMediaLibrary(): Promise<{ path: string; name: string; folder: string }[]> {
  if (!supabase) return [];
  const client = supabase;
  const { data, error } = await client.storage.from(MEDIA_BUCKET).list("image", {
    limit: 200,
    sortBy: { column: "created_at", order: "desc" },
  });
  if (error || !data) return [];
  return data
    .filter((object) => object.name && !object.name.endsWith("/"))
    .map((object) => {
      const { data: publicUrl } = client.storage.from(MEDIA_BUCKET).getPublicUrl(`image/${object.name}`);
      return { path: publicUrl.publicUrl, name: object.name, folder: "ذخیره‌سازی" };
    });
}

/** آپلود فایل ویدیوی درس — جایگزین /api/admin/academy/upload-video (بدون پراکسی) */
export async function uploadVideoFile(file: File): Promise<{
  ok: boolean;
  error?: string;
  video?: { id: string; url: string; storageKey: string; mime: string; sizeBytes: number };
}> {
  if (!supabase) return { ok: false, error: "storage_error" };
  const client = supabase;
  if (!["video/mp4", "video/webm"].includes(file.type)) return { ok: false, error: "unsupported_video_type" };

  const ext = file.type === "video/webm" ? "webm" : "mp4";
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const path = `video/${id}.${ext}`;

  const { error } = await client.storage.from(MEDIA_BUCKET).upload(path, file, {
    cacheControl: "31536000",
    contentType: file.type,
    upsert: false,
  });
  if (error) {
    if (/exceeded|too large|maximum/i.test(error.message)) return { ok: false, error: "file_too_large" };
    return { ok: false, error: "storage_error" };
  }

  const { data } = client.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  return {
    ok: true,
    video: { id, url: data.publicUrl, storageKey: path, mime: file.type, sizeBytes: file.size },
  };
}
