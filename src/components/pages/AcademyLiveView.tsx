import WebinarViewer from "@/components/academy/WebinarViewer";
import { AcademyLiveNotice } from "@/components/pages/AcademyLiveNotice";
import type { AcademyLiveModel } from "@/lib/academy/live-model";

/** Production live route: the current server-side gate decides whether the viewer may mount. */
export function AcademyLiveView({ model }: { model: AcademyLiveModel }) {
  if (model.kind === "notice") return <AcademyLiveNotice {...model} />;
  return <WebinarViewer {...model.viewer} locale={model.locale} />;
}
