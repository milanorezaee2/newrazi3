"use client";

import Image from "@/components/ui/SiteImage";
import Link from "next/link";
import { useState } from "react";
import {
  BookMarked,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Film,
  Check,
  Globe,
  Layers,
  Mic2,
  Play,
  Radio,
  Signal,
  Users,
  Video,
  Wifi,
  X,
  Zap,
} from "lucide-react";
import { cn, faNum, formatDuration, href, t } from "@/lib/utils";
import { Reveal } from "@/components/ui/Reveal";
import { useLocale } from "@/components/providers/AppProviders";
import { EnrollForm } from "@/components/academy/EnrollForm";
import type { Category } from "@/lib/types";
import type { EducationCardData } from "@/components/cards/EducationCard";
import { LiveEventBanner } from "@/components/academy/LiveEventBanner";
import type { EnrichedEducation } from "@/lib/data/enrich";
import { categoryPath } from "@/lib/seo/urls";
import { LibrarySidebar, type PublicBook } from "@/components/academy/LibrarySidebar";

/* ─── Types ─────────────────────────────────────────────────── */
type Tab = "all" | "course" | "workshop" | "webinar" | "books";
type SortKey = "popular" | "newest" | "price_asc" | "price_desc";

/** Real numbers computed on the server from published content + stored registrations. */
export interface AcademyStats {
  courses: number;
  lessons: number;
  minutes: number;
  instructors: number;
  enrollments: number;
  students: number;
}

export interface AcademyItemStat {
  enrollments: number;
  capacity: number;
  seatsLeft: number | null;
  videos: number;
  freeVideos: number;
  lessons: number;
  minutes: number;
}

export interface AcademyInstructorStat {
  authorId: string;
  items: number;
  courses: number;
  events: number;
  lessons: number;
  videos: number;
}

export type AcademyClientItem = Omit<EducationCardData, "videoFiles"> & { previewVideoUrl?: string };

interface Props {
  items: AcademyClientItem[];
  liveEvent?: EnrichedEducation | null;
  categories: Category[];
  /** Category id coming from `?category=<slug>` (the strip on the academy page). */
  initialCategory?: string;
  /** Whether the panel keeps the category list visible. */
  showCategories?: boolean;
  stats: AcademyStats;
  itemStats: Record<string, AcademyItemStat>;
  instructorStats: AcademyInstructorStat[];
  /** کتابخانه — the shelf shown under the sidebar; empty = no block. */
  books?: PublicBook[];
  /** Read-only migration preview; suppress API-backed enroll, live-status, and library actions. */
  previewOnly?: boolean;
}

/* ─── Real price helpers (no price set = free to watch) ─────── */
function priceOf(item: AcademyClientItem, locale: "fa" | "en"): { value: number; isFree: boolean } {
  const value = item.price?.[locale] ?? 0;
  return { value, isFree: value <= 0 };
}

function formatItemPrice(item: AcademyClientItem, locale: "fa" | "en"): string {
  const { value, isFree } = priceOf(item, locale);
  if (isFree) return locale === "fa" ? "رایگان" : "Free";
  return locale === "fa" ? `${faNum(value.toLocaleString("en-US"))} تومان` : `$${value}`;
}

function lessonsOf(item: AcademyClientItem): number {
  return item.lessonList?.length || item.lessons || 0;
}

function minutesOf(item: AcademyClientItem): number {
  const listed = item.lessonList?.reduce((sum, lesson) => sum + (lesson.durationMin ?? 0), 0) ?? 0;
  return listed || item.durationMin;
}

/* ─── Enroll / register modal ────────────────────────────────── */
function EnrollModal({
  item,
  stat,
  onClose,
  previewOnly = false,
}: {
  item: AcademyClientItem;
  stat?: AcademyItemStat;
  onClose: () => void;
  previewOnly?: boolean;
}) {
  const { locale, dict } = useLocale();
  const [previewVideoFailed, setPreviewVideoFailed] = useState(false);
  const isFA = locale === "fa";
  const { value: priceValue, isFree } = priceOf(item, locale);
  const priceLabel = isFree ? null : isFA ? `${faNum(priceValue.toLocaleString("en-US"))} تومان` : `$${priceValue}`;

  const previewVideoUrl = previewOnly ? undefined : item.previewVideoUrl;

  const typeLabel =
    item.type === "course"
      ? isFA
        ? "دوره آموزشی"
        : "Course"
      : item.type === "workshop"
        ? isFA
          ? "ورکشاپ"
          : "Workshop"
        : isFA
          ? "وبینار"
          : "Webinar";

  const learnPoints = (item.lessonList ?? []).slice(0, 3).map((lesson) => t(lesson.title, locale));

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-[#16212b]/45 backdrop-blur-sm" />
      <div
        className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-surface shadow-elevated"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header: the course's own preview video when the panel has one */}
        <div className="relative h-40 overflow-hidden bg-[#f6f2e9]">
          {previewVideoUrl && !previewVideoFailed ? (
            <video src={previewVideoUrl} poster={item.image || undefined} muted loop autoPlay playsInline preload="metadata" onError={() => setPreviewVideoFailed(true)} className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <Image src={item.image} alt="" fill sizes="600px" className="object-cover" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#16212b]/85 via-[#16212b]/25 to-transparent" />
          <button
            onClick={onClose}
            className="absolute end-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/85 text-[#16212b] shadow-soft hover:bg-white"
            aria-label={isFA ? "بستن" : "Close"}
          >
            <X className="h-4 w-4" />
          </button>
          <div className="absolute bottom-4 inset-x-5">
            <p className="text-caption text-white/70">{typeLabel}</p>
            <h3 className="font-semibold text-white text-balance line-clamp-2">{t(item.title, locale)}</h3>
          </div>
        </div>

        <div className="p-6">
          <div className="mb-5 grid grid-cols-2 gap-3 text-sm">
            <div className="flex items-center gap-2 rounded-lg bg-background-secondary px-3 py-2.5">
              <Clock className="h-4 w-4 text-accent shrink-0" />
              <span className="text-foreground-secondary tabular">{formatDuration(minutesOf(item), locale, dict.common)}</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-background-secondary px-3 py-2.5">
              <Signal className="h-4 w-4 text-accent shrink-0" />
              <span className="text-foreground-secondary">{dict.common[item.difficulty]}</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-background-secondary px-3 py-2.5">
              <Layers className="h-4 w-4 text-accent shrink-0" />
              <span className="text-foreground-secondary tabular">
                {isFA ? faNum(lessonsOf(item)) : lessonsOf(item)} {dict.common.lessons}
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-background-secondary px-3 py-2.5">
              {(stat?.enrollments ?? 0) > 0 ? (
                <>
                  <Users className="h-4 w-4 text-accent shrink-0" />
                  <span className="text-foreground-secondary tabular">
                    {isFA ? `${faNum(stat!.enrollments)} ثبت‌نام` : `${stat!.enrollments} enrolled`}
                  </span>
                </>
              ) : (
                <>
                  <Video className="h-4 w-4 text-accent shrink-0" />
                  <span className="text-foreground-secondary tabular">
                    {isFA ? `${faNum(stat?.videos ?? 0)} ویدیو` : `${stat?.videos ?? 0} videos`}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Real curriculum points from the lesson list the admin published */}
          {learnPoints.length > 0 && (
            <div className="mb-5 rounded-lg border border-border p-4">
              <p className="text-caption font-semibold text-foreground mb-3">
                {isFA ? "در این دوره یاد می‌گیرید:" : "What you'll learn:"}
              </p>
              <ul className="space-y-2">
                {learnPoints.map((point) => (
                  <li key={point} className="flex items-start gap-2 text-body-sm text-foreground-secondary">
                    <CheckCircle2 className="h-4 w-4 text-success shrink-0 mt-0.5" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mb-5 flex items-center justify-between border-t border-border pt-5">
            <span className="text-caption text-foreground-secondary">{isFA ? "هزینه" : "Fee"}</span>
            {isFree ? (
              <span className="font-display text-h4 text-success">{dict.common.free}</span>
            ) : (
              <span className="font-display text-h4 text-foreground tabular">{priceLabel}</span>
            )}
          </div>

          <EnrollForm
            item={{
              slug: item.slug,
              title: item.title,
              type: item.type,
              price: item.price,
              paymentLabel: priceLabel ?? undefined,
              paymentNote: item.paymentNote?.[isFA ? "fa" : "en"] || undefined,
            }}
            onDone={undefined}
            previewOnly={previewOnly}
          />
        </div>
      </div>
    </div>
  );
}

/* ─── Stat Card ──────────────────────────────────────────────── */
function StatCard({ icon: Icon, value, label }: { icon: React.ElementType; value: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-surface px-6 py-5 text-center">
      <Icon className="h-5 w-5 text-accent" />
      <span className="font-display text-h2 text-foreground tabular">{value}</span>
      <span className="text-caption text-foreground-secondary">{label}</span>
    </div>
  );
}

/* ─── Course Card (grid) ─────────────────────────────────────── */
function CourseCard({
  item,
  onEnroll,
  stat,
}: {
  item: AcademyClientItem;
  onEnroll: (item: AcademyClientItem) => void;
  stat?: AcademyItemStat;
}) {
  const { locale, dict } = useLocale();
  const isFA = locale === "fa";
  const { isFree } = priceOf(item, locale);
  const priceStr = formatItemPrice(item, locale);
  const url = href(locale, `/academy/${item.slug}`);

  const typeColors: Record<string, string> = {
    course: "bg-blue/10 text-blue",
    tutorial: "bg-accent-soft text-accent",
    path: "bg-teal-soft text-teal",
    article: "bg-success/10 text-success",
  };
  const typeLabels: Record<string, string> = {
    course: isFA ? "دوره" : "Course",
    tutorial: isFA ? "آموزش" : "Tutorial",
    path: isFA ? "مسیر" : "Path",
    article: isFA ? "مقاله" : "Article",
  };

  return (
    <article className="public-course-card group flex flex-col overflow-hidden rounded-xl border border-border bg-surface transition-all duration-300 hover:-translate-y-1 hover:shadow-medium">
      {/* Thumbnail */}
      <Link href={url} className="relative block aspect-[16/9] overflow-hidden bg-background-secondary">
        {item.image ? (
          <Image
            src={item.image}
            alt={t(item.title, locale)}
            fill
            sizes="(max-width:1024px) 50vw, 33vw"
            className="img-zoom object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted">
            {item.type === "course" ? <Film className="h-10 w-10" /> : item.type === "workshop" ? <Mic2 className="h-10 w-10" /> : <Radio className="h-10 w-10" />}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        <div className="absolute start-3 top-3">
          <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-caption font-medium backdrop-blur-sm", typeColors[item.type] ?? typeColors.course)}>
            {typeLabels[item.type] ?? dict.common[item.type]}
          </span>
        </div>
        {/* Real video count over the artwork */}
        {(stat?.videos ?? 0) > 0 && (
          <div className="absolute bottom-3 start-3 inline-flex items-center gap-1.5 rounded-full bg-[#16212b]/80 px-2.5 py-1 text-caption text-white backdrop-blur-sm tabular">
            <Play className="h-3 w-3 fill-white" />
            {isFA ? `${faNum(stat!.videos)} ویدیو` : `${stat!.videos} videos`}
          </div>
        )}
        {/* Popular badge — set by the admin in the panel */}
        {item.popular && (
          <div className="absolute end-3 top-3">
            <span className="inline-flex items-center gap-1 rounded-full bg-gold px-2.5 py-0.5 text-caption font-medium text-white backdrop-blur-sm">
              <Zap className="h-3 w-3 fill-current" />
              {isFA ? "محبوب" : "Popular"}
            </span>
          </div>
        )}
        {item.featured && !item.popular && (
          <div className="absolute end-3 top-3">
            <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-caption font-medium text-white backdrop-blur-sm">
              {isFA ? "منتخب" : "Featured"}
            </span>
          </div>
        )}
      </Link>

      {/* Body */}
      <div className="public-course-card-body flex flex-1 flex-col p-3.5 sm:p-5">
        {item.category && <p className="text-caption text-accent mb-1.5">{t(item.category.name, locale)}</p>}
        <Link href={url} className="mb-2 block text-[15px] font-semibold leading-snug text-foreground transition-colors line-clamp-2 hover:text-accent sm:text-base">
          {t(item.title, locale)}
        </Link>
        <p className="mb-3 line-clamp-2 text-[12.5px] leading-5 text-foreground-secondary sm:mb-4 sm:text-body-sm">{t(item.excerpt, locale)}</p>

        {/* Meta row — every value comes from the item itself */}
        <div className="mb-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-caption text-foreground-secondary sm:gap-x-4">
          <span className="inline-flex items-center gap-1 tabular">
            <Clock className="h-3.5 w-3.5" />
            {formatDuration(minutesOf(item), locale, dict.common)}
          </span>
          {lessonsOf(item) > 1 && (
            <span className="inline-flex items-center gap-1 tabular">
              <Layers className="h-3.5 w-3.5" />
              {isFA ? faNum(lessonsOf(item)) : lessonsOf(item)} {dict.common.lessons}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Signal className="h-3.5 w-3.5" />
            {dict.common[item.difficulty]}
          </span>
        </div>

        {/* Real registrations for this item */}
        {(stat?.enrollments ?? 0) > 0 && (
          <div className="mb-4 inline-flex items-center gap-1.5 text-caption text-success tabular">
            <Users className="h-3.5 w-3.5" />
            {isFA ? `${faNum(stat!.enrollments)} نفر ثبت‌نام کرده‌اند` : `${stat!.enrollments} enrolled`}
          </div>
        )}

        <div className="mt-auto flex items-center justify-between border-t border-border pt-4">
          {item.author ? (
            <div className="flex items-center gap-2 min-w-0">
              <span className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full">
                <Image src={item.author.avatar} alt="" fill sizes="28px" className="object-cover" />
              </span>
              <span className="truncate text-caption text-foreground-secondary">{t(item.author.name, locale)}</span>
            </div>
          ) : (
            <span />
          )}
          <div className="shrink-0">
            {isFree ? (
              <span className="font-semibold text-success">{dict.common.free}</span>
            ) : (
              <span className="font-display text-[15px] text-foreground tabular sm:text-h4">{priceStr}</span>
            )}
          </div>
        </div>
      </div>

      {/* CTA */}
      <div className="px-3.5 pb-3.5 sm:px-5 sm:pb-5">
        <button
          onClick={() => onEnroll(item)}
          className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover active:scale-[0.98]"
        >
          {isFree
            ? isFA
              ? "شروع رایگان"
              : "Start free"
            : isFA
              ? "ثبت‌نام در دوره"
              : "Enroll in course"}
        </button>
      </div>
    </article>
  );
}

/* ─── Event / Workshop Row ───────────────────────────────────── */
function EventRow({
  item,
  onEnroll,
  stat,
}: {
  item: AcademyClientItem;
  onEnroll: (item: AcademyClientItem) => void;
  stat?: AcademyItemStat;
}) {
  const { locale, dict } = useLocale();
  const isFA = locale === "fa";
  const { isFree } = priceOf(item, locale);
  const priceStr = formatItemPrice(item, locale);
  const url = href(locale, `/academy/${item.slug}`);
  const seatsLeft = stat?.seatsLeft ?? null;
  const capacity = stat?.capacity ?? 0;
  const eventStatus = item.liveEvent?.status ?? "ended";
  const isLive = eventStatus === "live";
  const isEnded = eventStatus === "ended" || eventStatus === "cancelled";

  return (
    <Reveal>
      <div className="public-event-row group flex flex-col gap-5 overflow-hidden rounded-xl border border-border bg-surface p-5 transition-shadow hover:shadow-medium sm:flex-row sm:items-center">
        <Link href={url} className="public-event-row-image relative h-28 w-full shrink-0 overflow-hidden rounded-lg bg-background-secondary sm:h-24 sm:w-36">
          {item.image ? (
            <Image src={item.image} alt="" fill sizes="144px" className="img-zoom object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-muted">
              {item.type === "course" ? <Film className="h-6 w-6" /> : item.type === "workshop" ? <Mic2 className="h-6 w-6" /> : <Radio className="h-6 w-6" />}
            </div>
          )}
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-caption font-medium",
              isLive ? "bg-red-500/10 text-red-600" : isEnded ? "bg-background-secondary text-muted" : "bg-success/10 text-success",
            )}>
              {isLive ? <Wifi className="h-3 w-3" /> : isEnded ? <CheckCircle2 className="h-3 w-3" /> : <Calendar className="h-3 w-3" />}
              {isFA ? isLive ? "در حال برگزاری" : isEnded ? eventStatus === "cancelled" ? "لغوشده" : "پایان‌یافته" : "زمان‌بندی‌شده" : isLive ? "Live now" : isEnded ? eventStatus === "cancelled" ? "Cancelled" : "Ended" : "Scheduled"}
            </span>
            {item.popular && (
              <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2.5 py-0.5 text-caption font-medium text-warning">
                <Zap className="h-3 w-3 fill-current" />
                {isFA ? "محبوب" : "Popular"}
              </span>
            )}
          </div>
          <Link href={url} className="font-semibold text-foreground hover:text-accent transition-colors line-clamp-1">
            {t(item.title, locale)}
          </Link>
          <p className="text-body-sm text-foreground-secondary line-clamp-1">{t(item.excerpt, locale)}</p>
          <div className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-caption text-foreground-secondary">
            <span className="inline-flex items-center gap-1 tabular">
              <Clock className="h-3.5 w-3.5" />
              {formatDuration(minutesOf(item), locale, dict.common)}
            </span>
            {/* Real seat situation, counted from stored registrations */}
            <span className="inline-flex items-center gap-1 tabular">
              <Users className="h-3.5 w-3.5" />
              {capacity > 0
                ? isFA
                  ? `${faNum(stat?.enrollments ?? 0)} از ${faNum(capacity)} صندلی پر شده`
                  : `${stat?.enrollments ?? 0} of ${capacity} seats taken`
                : isFA
                  ? `${faNum(stat?.enrollments ?? 0)} ثبت‌نام`
                  : `${stat?.enrollments ?? 0} enrolled`}
            </span>
            {item.liveEvent?.startsAt && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {new Intl.DateTimeFormat(isFA ? "fa-IR" : "en-GB", {
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(item.liveEvent.startsAt))}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Globe className="h-3.5 w-3.5" />
              {isFA ? "آنلاین" : "Online"}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-3">
          {isFree ? (
            <span className="font-semibold text-success">{dict.common.free}</span>
          ) : (
            <span className="font-display text-h4 whitespace-nowrap text-foreground tabular">{priceStr}</span>
          )}
          <button
            onClick={() => onEnroll(item)}
            disabled={isEnded}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-accent hover:bg-accent hover:text-accent-foreground active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isEnded
              ? isFA ? eventStatus === "cancelled" ? "لغوشده" : "پایان‌یافته" : eventStatus === "cancelled" ? "Cancelled" : "Ended"
              : seatsLeft !== null && seatsLeft <= 0
                ? isFA ? "تکمیل ظرفیت" : "Full"
                : isFA ? isLive ? "ورود به رویداد" : "ثبت‌نام"
                  : isLive ? "Join event" : "Register"}
          </button>
        </div>
      </div>
    </Reveal>
  );
}

/* ─── Instructor Card ────────────────────────────────────────── */
function InstructorCard({ item, stat }: { item: AcademyClientItem; stat?: AcademyInstructorStat }) {
  const { locale } = useLocale();
  const isFA = locale === "fa";
  if (!item.author) return null;

  return (
    <div className="public-instructor-card flex items-center gap-4 rounded-xl border border-border bg-surface p-4">
      <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full">
        <Image src={item.author.avatar} alt="" fill sizes="56px" className="object-cover" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-foreground">{t(item.author.name, locale)}</p>
        <p className="truncate text-body-sm text-foreground-secondary">{t(item.author.profession, locale)}</p>
        <p className="mt-0.5 text-caption text-muted tabular">
          {isFA
            ? `${faNum(stat?.courses ?? 0)} دوره · ${faNum(stat?.events ?? 0)} رویداد · ${faNum(stat?.lessons ?? 0)} درس`
            : `${stat?.courses ?? 0} courses · ${stat?.events ?? 0} events · ${stat?.lessons ?? 0} lessons`}
        </p>
      </div>
      <span className="shrink-0 text-caption text-muted">{t(item.author.name, locale)}</span>
    </div>
  );
}

/* ─── Main Client Component ──────────────────────────────────── */
export function AcademyClient({ items, liveEvent, categories, initialCategory, showCategories = true, stats, itemStats, instructorStats, books = [], previewOnly = false }: Props) {
  const { locale, dict } = useLocale();
  const isFA = locale === "fa";
  const [activeTab, setActiveTab] = useState<Tab>("all");
  const [activeCategory, setActiveCategory] = useState<string>(initialCategory && initialCategory !== "all" ? initialCategory : "all");
  const [sortKey, setSortKey] = useState<SortKey>("popular");
  const [enrollItem, setEnrollItem] = useState<AcademyClientItem | null>(null);

  const tabs: { key: Tab; label: string; icon: React.ElementType }[] = [
    { key: "all", label: isFA ? "همه" : "All", icon: BookOpen },
    { key: "webinar", label: isFA ? "وبینار" : "Webinars", icon: Globe },
    { key: "workshop", label: isFA ? "ورکشاپ" : "Workshops", icon: Calendar },
    { key: "course", label: isFA ? "فیلم‌های آموزشی" : "Recorded courses", icon: Video },
    { key: "books", label: isFA ? "کتاب‌ها" : "Books", icon: BookMarked },
  ];
  /* A count per tab, so the sidebar reads as an index rather than a menu. */
  const countFor = (key: Tab) =>
    key === "books"
      ? books.length
      : key === "all"
        ? items.length
        : items.filter((item) => item.type === key).length;

  const filtered = items.filter((item) => {
    const tabMatch = activeTab === "all" || item.type === activeTab;
    /* A hand-typed category has no record id; the page indexes it as custom:<slug>. */
    const catKey = item.categoryId || (item.categoryLabel?.fa?.trim() ? `custom:${item.slug}` : "");
    const catMatch = activeCategory === "all" || catKey === activeCategory;
    return tabMatch && catMatch;
  });

  const enrollments = (item: AcademyClientItem) => itemStats[item.slug]?.enrollments ?? 0;

  const sorted = [...filtered].sort((a, b) => {
    if (sortKey === "popular") {
      return (
        enrollments(b) - enrollments(a) ||
        (b.popular ? 1 : 0) - (a.popular ? 1 : 0) ||
        (b.featured ? 1 : 0) - (a.featured ? 1 : 0)
      );
    }
    if (sortKey === "newest") return b.publishedAt.localeCompare(a.publishedAt);
    const pa = priceOf(a, locale).value;
    const pb = priceOf(b, locale).value;
    if (sortKey === "price_asc") return pa - pb;
    if (sortKey === "price_desc") return pb - pa;
    return 0;
  });

  const gridItems = sorted.filter((i) => i.type === "course");
  const webinarItems = sorted.filter((i) => i.type === "webinar");
  const workshopItems = sorted.filter((i) => i.type === "workshop");

  const n = (v: number) => (isFA ? faNum(v) : String(v));

  const uniqueInstructorItems = items.reduce<AcademyClientItem[]>((acc, item) => {
    if (item.author && !acc.some((x) => x.authorId === item.authorId)) acc.push(item);
    return acc;
  }, []);
  const statFor = (authorId: string) => instructorStats.find((s) => s.authorId === authorId);

  return (
    <>
      {/*
        The catalogue: a sidebar that indexes the academy (all / webinars /
        workshops / courses, then categories and counts) and a content column
        that holds whatever the sidebar points at. One sticky frame on desktop,
        a compact list at the top of the page on a phone.
      */}
      <div className="public-academy-catalog-wrap container-x py-6 lg:py-10">
        <div className="public-academy-catalog lg:grid lg:grid-cols-[248px_minmax(0,1fr)] lg:items-start lg:gap-8">
          {/* ── Sidebar ─────────────────────────────────────────── */}
          <aside className="lg:sticky lg:top-[calc(var(--header-h)+1rem)]">
            <div className="overflow-hidden rounded-xl border border-border bg-background">
              <div className="hidden border-b border-border px-4 py-3 lg:block">
                <p className="text-label text-accent">{isFA ? "آکادمی" : "Academy"}</p>
                <p className="mt-0.5 text-caption text-muted">
                  {isFA ? "یک بخش را انتخاب کنید" : "Pick a section"}
                </p>
              </div>

              <nav aria-label={isFA ? "بخش‌های آکادمی" : "Academy sections"} className="p-1.5">
                <ul className="grid grid-cols-2 gap-0.5 lg:block">
                  {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.key;
                    return (
                      <li key={tab.key}>
                        <button
                          type="button"
                          onClick={() => setActiveTab(tab.key)}
                          aria-current={active ? "true" : undefined}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-[13px] transition-colors",
                            active
                              ? "bg-accent-soft font-semibold text-accent"
                              : "text-foreground-secondary hover:bg-background-secondary hover:text-foreground",
                          )}
                        >
                          <Icon className={cn("h-3.5 w-3.5 shrink-0", active ? "text-accent" : "text-muted")} />
                          <span className="min-w-0 flex-1 truncate">{tab.label}</span>
                          <span className={cn("shrink-0 text-[11px] tabular", active ? "text-accent" : "text-muted")}>
                            {n(countFor(tab.key))}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                {/* Categories belong to the content, so they live on the sidebar's lower half. */}
                {showCategories && <div className="mt-1.5 border-t border-border px-2.5 pb-1 pt-3">
                  <p className="mb-1.5 text-[11px] uppercase tracking-[0.1em] text-muted">
                    {dict.nav.categories}
                  </p>
                  <ul className="flex flex-wrap gap-1 lg:block lg:space-y-0.5">
                    <li className="lg:w-full">
                      <button
                        type="button"
                        onClick={() => setActiveCategory("all")}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 rounded-md px-1.5 py-1.5 text-start text-[12px] transition-colors",
                          activeCategory === "all" ? "font-semibold text-accent" : "text-foreground-secondary hover:text-foreground",
                        )}
                      >
                        <span className="truncate">{dict.common.all}</span>
                        {activeCategory === "all" && <Check className="h-3 w-3 shrink-0" />}
                      </button>
                    </li>
                    {categories.map((c) => (
                      <li key={c.id} className="lg:w-full">
                        {/* A category is a page with its own address, so it is a link, not a filter. */}
                        <Link
                          href={href(locale, categoryPath("academy", c.slug))}
                          onClick={() => setActiveCategory(c.id)}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 rounded-md px-1.5 py-1.5 text-start text-[12px] transition-colors",
                            activeCategory === c.id
                              ? "font-semibold text-accent"
                              : "text-foreground-secondary hover:text-foreground",
                          )}
                        >
                          <span className="truncate">{t(c.name, locale)}</span>
                          {activeCategory === c.id && <Check className="h-3 w-3 shrink-0" />}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>}
              </nav>

              <div className="hidden border-t border-border px-4 py-3 lg:block">
                <p className="text-[11px] leading-relaxed text-muted">
                  {isFA
                    ? `${n(stats.courses)} دوره · ${n(stats.lessons)} درس · ${n(stats.instructors)} مدرس`
                    : `${n(stats.courses)} courses · ${n(stats.lessons)} lessons · ${n(stats.instructors)} instructors`}
                </p>
              </div>
            </div>

          </aside>

          {/* ── Content ─────────────────────────────────────────── */}
          <main className="min-w-0">
            {/* what the current selection is, and how to reorder it */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="min-w-0">
                <h2 className="font-display text-h3 text-foreground">
                  {tabs.find((tab) => tab.key === activeTab)?.label}
                  {activeCategory !== "all" && (
                    <span className="text-muted">
                      {" · "}
                      {t(categories.find((c) => c.id === activeCategory)?.name ?? { fa: "", en: "" }, locale)}
                    </span>
                  )}
                </h2>
                <p className="mt-0.5 text-caption text-muted tabular">
                  {activeTab === "books"
                    ? `${n(books.length)} ${isFA ? "کتاب" : "books"}`
                    : `${n(sorted.length)} ${isFA ? "مورد" : "items"}`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {(activeCategory !== "all" || activeTab !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("all");
                      setActiveCategory("all");
                    }}
                    className="inline-flex items-center gap-1 text-caption text-muted transition-colors hover:text-foreground"
                  >
                    <X className="h-3 w-3" />
                    {dict.common.clear}
                  </button>
                )}
                <div className="relative">
                  <select
                    value={sortKey}
                    onChange={(e) => setSortKey(e.target.value as SortKey)}
                    aria-label={isFA ? "ترتیب" : "Sort"}
                    className="h-8 cursor-pointer appearance-none rounded-lg border border-border bg-background ps-3 pe-7 text-[12px] text-foreground focus:border-accent focus:outline-none"
                  >
                    <option value="popular">{isFA ? "محبوب‌ترین" : "Most popular"}</option>
                    <option value="newest">{isFA ? "جدیدترین" : "Newest"}</option>
                    <option value="price_asc">{isFA ? "ارزان‌ترین" : "Price: Low to High"}</option>
                    <option value="price_desc">{isFA ? "گران‌ترین" : "Price: High to Low"}</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute end-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted" />
                </div>
              </div>
            </div>

            {/* ── Webinars ───────────────────────────────────────── */}
            {(activeTab === "all" || activeTab === "webinar") && webinarItems.length > 0 && (
              <section data-plate className="section-plate mb-6 px-5 py-8 sm:px-8">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-display text-h4 text-foreground">{isFA ? "وبینارها" : "Webinars"}</h3>
                  <span className="text-caption text-muted tabular">
                    {n(webinarItems.length)} {isFA ? "رویداد" : "events"}
                  </span>
                </div>
                {liveEvent?.type === "webinar" && <div className="mb-4"><LiveEventBanner event={liveEvent} registeredCount={itemStats[liveEvent.slug]?.enrollments ?? 0} previewOnly={previewOnly} /></div>}
                <div className="flex flex-col gap-3">
                  {webinarItems.map((item) => (
                    <EventRow key={item.id} item={item} onEnroll={setEnrollItem} stat={itemStats[item.slug]} />
                  ))}
                </div>
              </section>
            )}

            {/* ── Workshops ──────────────────────────────────────── */}
            {(activeTab === "all" || activeTab === "workshop") && workshopItems.length > 0 && (
              <section data-plate className="section-plate mb-6 px-5 py-8 sm:px-8">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-display text-h4 text-foreground">{isFA ? "ورکشاپ‌ها" : "Workshops"}</h3>
                  <span className="text-caption text-muted tabular">
                    {n(workshopItems.length)} {isFA ? "رویداد" : "events"}
                  </span>
                </div>
                {liveEvent?.type === "workshop" && <div className="mb-4"><LiveEventBanner event={liveEvent} registeredCount={itemStats[liveEvent.slug]?.enrollments ?? 0} previewOnly={previewOnly} /></div>}
                <div className="flex flex-col gap-3">
                  {workshopItems.map((item) => (
                    <EventRow key={item.id} item={item} onEnroll={setEnrollItem} stat={itemStats[item.slug]} />
                  ))}
                </div>
              </section>
            )}

            {/* ── Courses / فیلم‌های آموزشی ──────────────────────── */}
            {(activeTab === "all" || activeTab === "course") && gridItems.length > 0 && (
              <section data-plate className="section-plate mb-6 px-5 py-8 sm:px-8">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-display text-h4 text-foreground">{isFA ? "فیلم‌های آموزشی" : "Courses"}</h3>
                  <span className="text-caption text-muted tabular">
                    {n(gridItems.length)} {isFA ? "مورد" : "items"}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5">
                  {gridItems.map((item, i) => (
                    <Reveal key={item.id} delay={i * 60}>
                      <CourseCard item={item} onEnroll={setEnrollItem} stat={itemStats[item.slug]} />
                    </Reveal>
                  ))}
                </div>
              </section>
            )}

            {/* ── Books / کتاب‌ها ───────────────────────────────── */}
            {activeTab === "books" && (
              <section data-plate className="section-plate mb-6 px-5 py-8 sm:px-8">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-display text-h4 text-foreground">{isFA ? "کتاب‌ها" : "Books"}</h3>
                  <span className="text-caption text-muted tabular">
                    {n(books.length)} {isFA ? "کتاب" : "books"}
                  </span>
                </div>
                {books.length > 0 ? (
                  <LibrarySidebar books={books} previewOnly={previewOnly} />
                ) : (
                  <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-[13px] text-muted">
                    {isFA
                      ? "هنوز کتابی روی قفسه نیست؛ کتاب‌های آکادمی به‌زودی همین‌جا منتشر می‌شوند."
                      : "No books on the shelf yet — academy books will be published here soon."}
                  </p>
                )}
              </section>
            )}

            {/* ── Empty state ───────────────────────────────────── */}
            {activeTab !== "books" && sorted.length === 0 && (
              <div className="py-20 text-center">
                <BookOpen className="mx-auto mb-4 h-10 w-10 text-muted" />
                <p className="font-semibold text-foreground">{dict.common.empty}</p>
                <p className="mt-1 text-body-sm text-foreground-secondary">{dict.common.emptyDesc}</p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("all");
                    setActiveCategory("all");
                  }}
                  className="mt-4 text-sm text-accent hover:underline"
                >
                  {dict.common.clear}
                </button>
              </div>
            )}

            {/* ── Instructors ───────────────────────────────────── */}
            {activeTab === "all" && uniqueInstructorItems.length > 0 && (
              <section data-plate className="section-plate mb-6 px-5 py-8 sm:px-8">
                <div className="mb-4">
                  <p className="mb-1 text-label text-accent">{isFA ? "مدرسین" : "Instructors"}</p>
                  <h3 className="font-display text-h4 text-foreground">
                    {isFA ? "آموزش از بهترین‌ها" : "Learn from the best"}
                  </h3>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {uniqueInstructorItems.slice(0, 6).map((item) => (
                    <InstructorCard key={item.authorId} item={item} stat={statFor(item.authorId)} />
                  ))}
                </div>
              </section>
            )}

            {/* ── Real counts ───────────────────────────────────── */}
            <div className="mt-8 border-t border-border pt-6">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard icon={BookOpen} value={n(stats.courses)} label={isFA ? "دوره آموزشی" : "Courses"} />
                <StatCard icon={Video} value={n(stats.lessons)} label={isFA ? "درس" : "Lessons"} />
                <StatCard icon={Users} value={n(stats.instructors)} label={isFA ? "مدرس" : "Instructors"} />
                <StatCard icon={Calendar} value={n(stats.enrollments)} label={isFA ? "ثبت‌نام واقعی" : "Real enrollments"} />
              </div>
              <p className="mt-3 text-caption text-muted">
                {isFA
                  ? `مجموع ${faNum(Math.round(stats.minutes / 60))} ساعت آموزش در ${faNum(stats.courses)} دوره. آمار از محتوای منتشرشده و ثبت‌نام‌های واقعی محاسبه می‌شود.`
                  : `${Math.round(stats.minutes / 60)} hours of teaching across ${stats.courses} courses. Numbers come from published content and real registrations.`}
              </p>
            </div>
          </main>
        </div>
      </div>

      {/* ── Register modal ────────────────────────────────────── */}
      {enrollItem && (
        <EnrollModal item={enrollItem} stat={itemStats[enrollItem.slug]} onClose={() => setEnrollItem(null)} previewOnly={previewOnly} />
      )}
    </>
  );
}
