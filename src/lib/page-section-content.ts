import type { PageKey, PageSectionItem, PageSectionCopy } from "@/lib/page-settings";

/**
 * The copy each public section ships with.
 *
 * The admin panel uses this to pre-fill an editor and to offer «reset to the
 * built-in text»; the pages keep their own inline copy for layout reasons, but
 * every string here matches what they render. Keep the two in sync — the tests
 * assert that each id exists in the section vocabulary.
 */

export type SectionKind = "copy" | "copy+list" | "toggle";

/** Logical copy groups a section renders (both languages are edited together). */
export type SectionField = "eyebrow" | "title" | "description";

/** Which inputs each row of a list section actually uses. */
export type RowField = "icon" | "title" | "text" | "meta";

export interface SectionBlueprint {
  id: string;
  kind: SectionKind;
  /** Which copy fields this section actually renders. */
  fields: SectionField[];
  copy: PageSectionCopy;
  /** Shipped rows for sections built from a list. */
  items?: PageSectionItem[];
  /** Inputs the section's rows render — omit for the full set. */
  rowFields?: RowField[];
  /** What the section controls, in one line. */
  noteFa: string;
  /**
   * Live card count this section renders, when the eye toggle would remove more
   * than its own heading (a whole catalogue, a strip that lives elsewhere).
   */
  impact?: { cards?: number; labelFa: string };
  /**
   * Turning this off removes content the panel cannot show here, so the toggle
   * asks for confirmation first. Reserved for the catalogue.
   */
  dangerousOff?: string;
}

const item = (
  id: string,
  titleFa: string,
  titleEn: string,
  textFa: string,
  textEn: string,
  meta?: { fa?: string; en?: string },
): PageSectionItem => ({
  id,
  titleFa,
  titleEn,
  textFa,
  textEn,
  ...(meta?.fa ? { metaFa: meta.fa } : {}),
  ...(meta?.en ? { metaEn: meta.en } : {}),
});

export const PORTFOLIO_BLUEPRINT: SectionBlueprint[] = [
  {
    id: "intro",
    kind: "copy",
    fields: ["title", "description"],
    noteFa: "نام و سمت بنیان‌گذار؛ عکس و آمار از پروفایل مدرس خوانده می‌شود.",
    copy: {
      titleFa: "راضیه خیری‌پور",
      titleEn: "Razieh Kheiripour",
      descriptionFa: "طراح پترن، کاغذدیواری، پارچه و پرده · استادیار هنرهای تزئینی",
      descriptionEn: "Pattern, wallpaper, textile & drapery designer · Assistant professor of decorative arts",
    },
  },
  {
    id: "works",
    kind: "copy",
    fields: ["eyebrow", "title", "description"],
    noteFa: "سرتیتر بخش آثار؛ خودِ آثار در تب «پورتفولیو» مدیریت می‌شوند.",
    copy: {
      eyebrowFa: "آثار و پروژه‌ها",
      eyebrowEn: "Works & projects",
      titleFa: "آثار منتخب و روایت‌های طراحی",
      titleEn: "Selected works & design stories",
      descriptionFa: "نگاهی به طراحی پترن، ساخت پارچه، ترکیب رنگ و پروژه‌های پوشیدنی و فضایی.",
      descriptionEn: "A look at pattern design, textile making, colour, and wearable or spatial work.",
    },
  },
  {
    id: "trust",
    kind: "toggle",
    fields: [],
    noteFa: "نوار کارفرمایان و حوزه‌ها؛ فقط وقتی بخش «آثار و پروژه‌ها» نمایان باشد دیده می‌شود.",
    copy: {},
  },
  {
    id: "academy",
    kind: "copy",
    fields: ["eyebrow", "title", "description"],
    noteFa: "پل آکادمی؛ کارت‌ها از محتوای آکادمی می‌آیند.",
    copy: {
      eyebrowFa: "آکادمی آتلیه رزی",
      eyebrowEn: "Rosie Atelier Academy",
      titleFa: "این تکنیک‌ها را در آکادمی یاد بگیرید",
      titleEn: "Learn these techniques at the academy",
      descriptionFa:
        "همان روش‌هایی که پشت این آثار است — از طراحی موتیف و تکرار بی‌درز تا رنگ و مقیاس برای کاغذدیواری و پارچه — در قالب دوره، کارگاه و رویداد زنده.",
      descriptionEn:
        "The same methods behind these works — motif design, seamless repeats, colour and scale for wallpaper and textile — as courses, workshops and live events.",
    },
  },
  {
    id: "collaboration",
    kind: "copy",
    fields: ["title", "description"],
    noteFa: "دعوت به همکاری در پایان صفحه؛ برچسب دکمه‌ها از پروفایل می‌آید.",
    copy: {
      titleFa: "همکاری، سفارش سازمانی یا کارگاه",
      titleEn: "Collaboration, commissions or workshops",
      descriptionFa:
        "برای پروژه‌های سفارشی، تولید اختصاصی، همکاری با برندها یا برگزاری کارگاه و جلسه‌ی زنده در آکادمی آتلیه رزی، راه‌های زیر باز است.",
      descriptionEn:
        "For custom projects, exclusive production, brand collaborations or hosting a workshop and live session at Rosie Atelier Academy, these are the ways in.",
    },
  },
];

export const ACADEMY_BLUEPRINT: SectionBlueprint[] = [
  {
    id: "categories",
    kind: "toggle",
    fields: [],
    noteFa: "نوار دسته‌بندی‌ها؛ از دسته‌بندی‌های دوره‌ها ساخته می‌شود.",
    copy: {},
  },
  {
    id: "trust",
    kind: "copy+list",
    fields: [],
    rowFields: ["title"],
    noteFa: "نوار تضمین‌های آکادمی. هر ردیف یک وعده است که با ✓ و فقط با عنوانش نمایش داده می‌شود؛ اگر همهٔ ردیف‌ها حذف شوند نوار پنهان می‌ماند.",
    copy: {},
    items: [
      { id: "g1", titleFa: "ثبت‌نام آنلاین با پیگیری در پنل", titleEn: "Online enrollment tracked in the panel" },
      { id: "g2", titleFa: "ظرفیت محدود رویدادهای زنده", titleEn: "Limited seats on live events" },
      { id: "g3", titleFa: "پیش‌نمایش درس رایگان", titleEn: "Free lesson previews" },
      { id: "g4", titleFa: "پشتیبانی از طریق صفحه تماس", titleEn: "Support through the contact page" },
    ],
  },
  {
    id: "catalogue",
    kind: "toggle",
    fields: [],
    noteFa: "فهرست دوره‌ها، ورکشاپ‌ها و وبینارها؛ کارت‌ها از تب «آکادمی» خوانده می‌شوند.",
    impact: { labelFa: "همهٔ دوره‌ها، ورکشاپ‌ها و وبینارها روی سایت" },
    dangerousOff:
      "خاموش‌کردن این بخش، فهرست کامل دوره‌ها، ورکشاپ‌ها و وبینارها را از صفحهٔ آکادمی برمی‌دارد؛ محتوا پاک نمی‌شود ولی هیچ‌کس آن را روی سایت نمی‌بیند. ادامه می‌دهید؟",
    copy: {},
  },
  {
    id: "learn",
    kind: "copy+list",
    fields: ["eyebrow", "title", "description"],
    rowFields: ["icon", "title", "text", "meta"],
    noteFa: "کارت‌های «چرا این آکادمی»: نماد، عنوان، توضیح و برچسب کوتاه.",
    copy: {
      eyebrowFa: "چرا آکادمی آتلیه رزی",
      eyebrowEn: "Why Rosie Atelier Academy",
      titleFa: "هر آنچه نیاز داری در یک جا",
      titleEn: "Everything you need in one place",
      descriptionFa:
        "از آموزش‌های کوتاه ویدیویی تا دوره‌های جامع حرفه‌ای و رویدادهای زنده — ما هر سطحی را پوشش می‌دهیم.",
      descriptionEn:
        "From short video tutorials to comprehensive professional courses and live events — we cover every level.",
    },
    items: [
      item("learn-1", "دوره‌های جامع", "Comprehensive Courses", "دوره‌های ساختارمند با درس‌های مرحله‌به‌مرحله و تمرین‌های عملی.", "Structured courses with step-by-step lessons and practical exercises.", { fa: "🎓", en: "🎓" }),
      item("learn-2", "ورکشاپ‌های زنده", "Live Workshops", "جلسات تعاملی آنلاین با مدرس، امکان پرسش و پاسخ مستقیم و تمرین در لحظه.", "Interactive online sessions with the instructor, live Q&A and real-time exercises.", { fa: "🎥", en: "🎥" }),
      item("learn-3", "وبینارهای تخصصی", "Expert Webinars", "وبینارهای کوتاه با متخصصان صنعت — برای به‌روز ماندن با آخرین ترندها و تکنیک‌ها.", "Short webinars with industry experts — stay updated with the latest trends.", { fa: "📡", en: "📡" }),
      item("learn-4", "آموزش‌های ویدیویی", "Video Tutorials", "آموزش‌های کوتاه و تمرکز‌دار که یک مهارت خاص را عمیق آموزش می‌دهند.", "Short, focused tutorials that teach one specific skill in depth.", { fa: "📹", en: "📹" }),
      item("learn-5", "مسیر یادگیری", "Learning Paths", "برنامه‌ریزی شده از صفر تا حرفه‌ای — مجموعه‌ای از دوره‌ها در کنار هم.", "Planned from zero to professional — a curated set of courses together.", { fa: "🗺️", en: "🗺️" }),
      item("learn-6", "پروژه‌های عملی", "Real Projects", "هر دوره با یک پروژه واقعی پایان می‌یابد که می‌توانی در پورتفولیوی خود استفاده کنی.", "Every course ends with a real project you can add to your portfolio.", { fa: "🏆", en: "🏆" }),
    ],
  },
  {
    id: "curriculum",
    kind: "copy",
    /* Only the eyebrow is this section's own text: title/description are the
       featured course's name and excerpt, edited in «آکادمی → دوره‌ها». */
    fields: ["eyebrow"],
    noteFa: "برنامهٔ درسی دورهٔ شاخص. عنوان و توضیح زیر آن، نام و خلاصهٔ خود دوره است که در آکادمی → دوره‌ها ویرایش می‌شود.",
    copy: {
      eyebrowFa: "برنامه دوره منتخب",
      eyebrowEn: "Featured curriculum",
    },
  },
  {
    id: "videos",
    kind: "copy",
    fields: ["eyebrow", "title", "description"],
    noteFa: "گالری ویدیوهای درس؛ فقط ویدیوهای عمومی یا خریداری‌شده.",
    copy: {
      eyebrowFa: "ویدیوهای آکادمی",
      eyebrowEn: "Academy videos",
      titleFa: "پیش‌نمایش درس‌ها را ببین",
      titleEn: "Watch the lesson previews",
      descriptionFa: "ویدیوهای آپلودشده در پنل آکادمی؛ هر ویدیوی رایگان همین‌جا پخش می‌شود.",
      descriptionEn: "Videos uploaded in the academy panel — every free preview plays right here.",
    },
  },
  {
    id: "portfolio",
    kind: "copy",
    fields: ["eyebrow", "title", "description"],
    noteFa: "پل پورتفولیو؛ کارت آثار از تب «پورتفولیو» می‌آید.",
    copy: {
      eyebrowFa: "پورتفولیوی آتلیه",
      eyebrowEn: "Studio portfolio",
      titleFa: "نتیجه‌ی این آموزش‌ها در آثار واقعی",
      titleEn: "Where this training ends up — real work",
      descriptionFa:
        "پروژه‌های اجراشده‌ی آتلیه: طراحی پترن، ساخت پارچه، ترکیب رنگ و فضاهایی که با همین روش‌ها ساخته شده‌اند.",
      descriptionEn:
        "Realised studio projects: pattern design, textile making, colour and spaces built with these very methods.",
    },
  },
  {
    id: "testimonials",
    kind: "copy",
    fields: ["eyebrow", "title", "description"],
    noteFa: "نقل‌قول هنرجویان؛ تا نقلی در تب آکادمی ثبت نشود پنهان است.",
    copy: {
      eyebrowFa: "از زبان هنرجویان",
      eyebrowEn: "In their words",
      titleFa: "نتیجه‌ی واقعی، از زبان کسانی که گذراندند",
      titleEn: "Real outcomes, from the people who took it",
      descriptionFa: "",
      descriptionEn: "",
    },
  },
  {
    id: "process",
    kind: "copy+list",
    fields: ["eyebrow", "title", "description"],
    rowFields: ["icon", "title", "text"],
    noteFa: "مسیر سه‌مرحله‌ای شروع یادگیری؛ نماد هر ردیف شمارهٔ قدم می‌شود.",
    copy: {
      eyebrowFa: "چطور کار می‌کند",
      eyebrowEn: "How it works",
      titleFa: "شروع تنها ۳ قدم فاصله دارد",
      titleEn: "Just 3 steps away from learning",
      descriptionFa: "",
      descriptionEn: "",
    },
    items: [
      item("step-1", "دوره را انتخاب کن", "Choose a course", "از بین دوره‌ها، ورکشاپ‌ها و وبینارها آنچه به نیازت می‌خورد را پیدا کن.", "Find what fits your needs from courses, workshops and webinars.", { fa: "۱", en: "1" }),
      item("step-2", "ثبت‌نام کن", "Enroll", "فرم ثبت‌نام را پر کن؛ ثبت‌نامت همان لحظه در پنل آکادمی ذخیره می‌شود.", "Fill in the form — your registration is stored in the academy panel instantly.", { fa: "۲", en: "2" }),
      item("step-3", "یاد بگیر و بساز", "Learn & build", "درس‌ها را دنبال کن، پروژه عملی بساز و از پیش‌نمایش‌های رایگان شروع کن.", "Follow the lessons, build the project and start from the free previews.", { fa: "۳", en: "3" }),
    ],
  },
];

export const SECTION_BLUEPRINTS: Record<PageKey, SectionBlueprint[]> = {
  portfolio: PORTFOLIO_BLUEPRINT,
  academy: ACADEMY_BLUEPRINT,
};

export function blueprintFor(page: PageKey, id: string): SectionBlueprint | undefined {
  return SECTION_BLUEPRINTS[page].find((entry) => entry.id === id);
}
