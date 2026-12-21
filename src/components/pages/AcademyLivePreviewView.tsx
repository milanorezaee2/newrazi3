import { AcademyLiveNotice } from "@/components/pages/AcademyLiveNotice";
import type { AcademyLiveModel } from "@/lib/academy/live-model";

/** Never mounts WebinarViewer or performs API writes in the read-only Vite preview. */
export function AcademyLivePreviewView({ model }: { model: AcademyLiveModel }) {
  if (model.kind === "notice") return <AcademyLiveNotice {...model} />;
  return (
    <AcademyLiveNotice
      locale={model.locale}
      title={model.viewer.title}
      slug={model.viewer.slug}
      message={model.locale === "fa"
        ? "صفحه و وضعیت دسترسی در پیش‌نمایش دیده می‌شود؛ پخش زنده، چت و پرسش‌وپاسخ پس از انتقال امن APIهای realtime فعال می‌شوند."
        : "The page and access state are previewed here. Live playback, chat and Q&A will be enabled after the realtime APIs are migrated safely."}
    />
  );
}
