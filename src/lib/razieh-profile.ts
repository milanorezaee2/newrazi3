/**
 * The founder's profile — the content of the introduction that opens the
 * portfolio page (/{locale}/portfolio).
 *
 * Kept as plain data (not dictionaries) so both the portfolio page and any
 * future surface can render it, and so the copy lives in one editable place.
 * Every string is bilingual: `fa` is the primary voice, `en` its translation.
 */
import type { Localized } from "@/lib/i18n/types";

const L = (fa: string, en: string): Localized => ({ fa, en });

export interface ProfileStat {
  value: Localized;
  label: Localized;
}

export interface ProfileFact {
  label: Localized;
  value: Localized;
}

export interface ProfileMilestone {
  period: Localized;
  title: Localized;
  text: Localized;
}

/** A short marginal note beside the reading column. The key stays Latin. */
export interface ProfileSideNote {
  k: Localized;
  v: Localized;
}

export const RAZIEH_PROFILE = {
  eyebrow: L("معرفی بنیان‌گذار", "About the founder"),

  name: L("راضیه خیری‌پور", "Razieh Kheiripour"),
  latin: "Razieh Kheiripour",

  role: L(
    "طراح پترن، کاغذدیواری، پارچه و پرده · استادیار هنرهای تزئینی",
    "Pattern, wallpaper, textile & drapery designer · Assistant professor of decorative arts",
  ),

  portraitAlt: L(
    "میز کار راضیه خیری‌پور؛ اسکچ‌های بوته‌جقه، پالت آبرنگ و نمونه‌پارچه‌ها",
    "Razieh Kheiripour's worktable — boteh sketches, a watercolour palette and fabric swatches",
  ),

  /** Photo caption under the portrait, magazine-style. */
  portraitCaption: L(
    "از میز کار تا دیوار — آتلیه رزی، تهران",
    "From the worktable to the wall — Rosie Atelier, Tehran",
  ),

  since: L("از سال ۱۳۸۸", "Studio practice since 2009"),

  /**
   * The introduction, in order: the lead (drop-capped), the method, and the
   * teaching/academy paragraph. The first-person block sits between the
   * second and third paragraphs on the page.
   */
  bio: [
    L(
      "راضیه خیری‌پور طراح پترن، کاغذدیواری، پارچه و پرده است؛ پانزده سال در فاصلهٔ میان پژوهش و آموزش دانشگاهی هنرهای تزئینی و طراحیِ کاربردی برای دیوار، پارچه و فضا کار کرده است — از نقش‌مایهٔ ایرانی تا کف کارگاه‌های تولید امروز.",
      "Razieh Kheiripour is a pattern, wallpaper, textile and drapery designer who has spent fifteen years between university research and teaching in the decorative arts and applied design for walls, textiles and space — from Iranian ornament to the floor of today's production workshops.",
    ),
    L(
      "روش او تکنیک‌محور است: طراحی و اسکچ دستی، رنگ‌آمیزی با گواش و آبرنگ، دیجیتال‌سازی و ساخت تکرار هندسی، و اصلاح رنگ بر اساس روش تولید. خروجی نهایی برای او یک تصویر قشنگ نیست؛ محصولی قابل تولید است که باید هم روی دیوار درست بنشیند و هم در کارگاه قابل تکرار باشد.",
      "Her method is technique-led: hand sketching, gouache and watercolour studies, digitising and building the repeating geometry, and colour-correcting for each production route. The outcome is never just a pretty image; it is a manufacturable product that must sit right on the wall and repeat reliably in the workshop.",
    ),
    L(
      "تدریس و پژوهش بخش جدانشدنی کار اوست؛ همان تجربه‌ای که امروز در آکادمی آتلیه رزی به‌شکل درس، کارگاه و جلسهٔ زنده در اختیار طراحان جوان‌تر قرار می‌گیرد.",
      "Teaching and research are inseparable from her practice — the same experience the Rosie Atelier Academy now passes on to younger designers as courses, workshops and live sessions.",
    ),
  ] as Localized[],

  /** One line pulled out of the biography and set as a display quote. */
  pullQuote: L(
    "نقش‌مایه وقتی زنده است که بی‌درز تکرار شود؛ از اسکچ روی کاغذ تا دیوار.",
    "A motif lives only when it repeats without a seam — from the sketch on paper to the wall.",
  ),

  /** The founder's own voice, set apart between the biography paragraphs. */
  firstPerson: L(
    "من طراحی را با نقش شروع کردم، نه با تصویر؛ با بوته‌جقه و اسلیمی روی حاشیهٔ دفترها. امروز همان خط را تا فایلِ بی‌درزِ چاپ و دیوارِ خانه‌ها دنبال می‌کنم — و هر طرحی که از استودیو بیرون می‌رود، باید هم دیوار را بسازد و هم در تولید زنده بماند.",
    "I started with the motif, not the image — boteh and arabesque along the margin of my notebooks. Today I follow the same line all the way to the seamless print file and the wall; and every piece that leaves the studio has to build the wall and stay alive in production.",
  ),
  firstPersonSig: L(
    "راضیه خیری‌پور · از زبان خودش",
    "Razieh Kheiripour · in her own words",
  ),

  /** Small chips under the role line. */
  expertiseLabel: L("حوزه‌های تخصص", "Fields of expertise"),

  disciplines: [
    L("پترن", "Pattern"),
    L("کاغذدیواری", "Wallpaper"),
    L("پارچه", "Textile"),
    L("پرده", "Drapery"),
    L("نقوش سنتی", "Traditional motifs"),
    L("طراحی برای تولید", "Design for production"),
  ] as Localized[],

  /** Marginal notes beside the reading column; keys render as small caps. */
  sideNotes: [
    {
      k: L("Field", "Field"),
      v: L(
        "پترن · کاغذدیواری · پارچه · پرده · نقوش سنتی",
        "Pattern · wallpaper · textile · drapery · traditional motifs",
      ),
    },
    {
      k: L("Method", "Method"),
      v: L(
        "اسکچ دستی، گواش و آبرنگ، دیجیتال‌سازی و ساخت تکرار برای تولید",
        "Hand sketching, gouache and watercolour, digitising and repeat building for production",
      ),
    },
    {
      k: L("Practice", "Practice"),
      v: L(
        "استادیار گروه هنرهای تزئینی · تدریس و پژوهش نقش ایرانی",
        "Assistant professor, decorative arts · teaching and research of Iranian ornament",
      ),
    },
    {
      k: L("Studio", "Studio"),
      v: L(
        "آتلیه رزی، تهران — مارکت‌پلیس، فروشگاه، گالری و آکادمی",
        "Rosie Atelier, Tehran — marketplace, store, gallery and academy",
      ),
    },
  ] as ProfileSideNote[],

  stats: [
    { value: L("+۱۵", "15+"), label: L("سال تجربه‌ی طراحی", "Years of design practice") },
    { value: L("+۲۰۰", "200+"), label: L("پترن و طرح خلق‌شده", "Patterns and surface designs") },
    { value: L("۱۲", "12"), label: L("نمایشگاه داخلی و بین‌المللی", "National & international exhibitions") },
    { value: L("۱۲۰۰+", "1,200+"), label: L("دانشجو و همراه آکادمی", "Students and academy members") },
  ] as ProfileStat[],

  timelineTitle: L("مسیر حرفه‌ای", "Professional path"),
  timeline: [
    {
      period: L("۱۳۸۸ · ۲۰۰۹", "2009"),
      title: L("آغاز فعالیت حرفه‌ای", "A studio of her own"),
      text: L(
        "شروع کار مستقل در طراحی پترن و سطح؛ سالی که استودیوی شخصی با نام R.K شکل گرفت و نخستین مجموعه‌های نقش‌مایه‌محور طراحی شدند.",
        "She began working independently in pattern and surface design — the year the R.K studio took shape and the first motif-led collections were drawn.",
      ),
    },
    {
      period: L("۱۳۹۰ تا امروز", "Since the 2010s"),
      title: L("تدریس و پژوهش دانشگاهی", "Teaching and academic research"),
      text: L(
        "آموزش طراحی پترن و منسوجات در گروه هنرهای تزئینی، و پژوهش در بازخوانی نقوش ایرانی برای تولید معاصر.",
        "Teaching pattern and textile design in the decorative arts, and researching how Iranian motifs can be re-read for contemporary production.",
      ),
    },
    {
      period: L("۱۴۰۲ · ۲۰۲۳", "2023"),
      title: L("تأسیس آتلیه رزی", "Rosie Atelier is founded"),
      text: L(
        "راه‌اندازی اکوسیستمی از مارکت‌پلیس پترن، فروشگاه محصولات اختصاصی، گالری پورتفولیو و آکادمی — با این ایده که پترن‌های خوب باید راهی مستقیم به دیوار و پارچه داشته باشند.",
        "An ecosystem of a pattern marketplace, an exclusive product store, a portfolio gallery and an academy — built on the idea that good patterns deserve a direct path to walls and textiles.",
      ),
    },
    {
      period: L("امروز", "Today"),
      title: L("آتلیه، آکادمی و همکاری با صنعت", "Studio, academy and industry work"),
      text: L(
        "همکاری با معماران، برندهای دکوراسیون و مجموعه‌های مهمان‌نوازی؛ پذیرش سفارش سازمانی، تولید سفارشی و برگزاری کارگاه و جلسه‌ی زنده.",
        "Working with architects, décor brands and hospitality projects — institutional commissions, custom production, workshops and live sessions.",
      ),
    },
  ] as ProfileMilestone[],

  factsTitle: L("در یک نگاه", "At a glance"),
  facts: [
    { label: L("جایگاه دانشگاهی", "Academic role"), value: L("استادیار گروه هنرهای تزئینی", "Assistant professor, decorative arts") },
    { label: L("حوزه‌ی کار", "Field of work"), value: L("پترن · کاغذدیواری · پارچه · پرده", "Pattern · wallpaper · textile · drapery") },
    { label: L("نحوه‌ی همکاری", "Ways to work"), value: L("حضوری (تهران) · آنلاین · سازمانی", "In person (Tehran) · Remote · Institutional") },
    { label: L("مستقر در", "Based in"), value: L("تهران، ایران", "Tehran, Iran") },
  ] as ProfileFact[],

  signatureRole: L("بنیان‌گذار آتلیه رزی · طراح پترن", "Founder of Rosie Atelier · Pattern designer"),
  monogram: "R.K",

  ctaWorks: L("آثار و پروژه‌های اجراشده", "Works & realised projects"),
  ctaStart: L("شروع همکاری و سفارش", "Start a project"),
  ctaAcademy: L("یادگیری در آکادمی", "Learn at the academy"),

  collaboration: {
    title: L("همکاری، سفارش سازمانی یا کارگاه", "Collaboration, commissions or workshops"),
    text: L(
      "برای پروژه‌های سفارشی، تولید اختصاصی، همکاری با برندها یا برگزاری کارگاه و جلسه‌ی زنده در آکادمی آتلیه رزی، راه‌های زیر باز است.",
      "For custom projects, exclusive production, brand collaborations or hosting a workshop and live session at Rosie Atelier Academy, these are the ways in.",
    ),
    links: [
      { label: L("آکادمی آتلیه رزی", "Rosie Atelier Academy"), path: "/academy" },
      { label: L("پورتفولیوی آثار", "Portfolio of works"), path: "/portfolio" },
      { label: L("ایمیل به آتلیه", "Email the atelier"), path: "mailto:hello@rosieatelier.com" },
    ] as { label: Localized; path: string }[],
  },

  /** Where the introduction goes on to — the academy. */
  academyBridge: {
    label: L("یادگیری با راضیه — آکادمی آتلیه رزی", "Learn with Razieh — Rosie Atelier Academy"),
    note: L(
      "درس‌ها، کارگاه‌ها و جلسه‌های زندهٔ طراحی پترن، مستقیماً از تجربهٔ کارگاه و کلاسِ او.",
      "Pattern-design courses, workshops and live sessions — straight from her studio and classroom.",
    ),
    cta: L("مشاهدهٔ دوره‌ها", "View courses"),
    href: "/academy",
  },
} as const;

export type RaziehProfile = typeof RAZIEH_PROFILE;
