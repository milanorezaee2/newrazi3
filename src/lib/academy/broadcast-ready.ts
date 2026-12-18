import { publicSiteContent } from "@/lib/artist/public-profile";
import type { EducationItem, SiteContent } from "@/lib/types";

/** Only advertise the room for the exact routing configuration confirmed by the server. */
export function isSavedEvent(form: EducationItem, site: SiteContent | null): boolean {
  if (!site || !form.slug || /[/?#%]/.test(form.slug)) return false;
  const item = publicSiteContent(site).education.find((entry) =>
    entry.slug === form.slug && (entry.type === "webinar" || entry.type === "workshop"),
  );
  if (!item || item.id !== form.id || item.type !== form.type || !item.liveEvent || !form.liveEvent) return false;
  // Keep every link disabled while the drawer contains changes not confirmed by the server.
  return JSON.stringify(item) === JSON.stringify(form);
}
