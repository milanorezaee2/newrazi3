"use client";

/**
 * کتابخانه — the academy's book shelf, from the studio's side.
 *
 * One sidebar (the shelf), one form. A book is free until a price is typed;
 * a priced book is only downloadable by a visitor whose registration the studio
 * confirms. The file is uploaded straight after the record is created, and the
 * record itself travels with the rest of the content document — so «ذخیره»
 * means the same thing here as everywhere else in the panel.
 */

import { useMemo, useRef, useState } from "react";
import {
  BookOpen,
  ChevronRight,
  Download,
  FileText,
  Loader2,
  Plus,
  Trash2,
  Upload,
  Wallet,
} from "lucide-react";
import { TabRail } from "@/components/admin/TabRail";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Input";

import type { LibraryBook, SiteContent } from "@/lib/types";
import { supabaseConfigured } from "@/lib/supabase/client";
import { deleteLibraryFiles, openLibraryBook, uploadLibraryFile } from "@/lib/supabase/library";

const FORMATS = [
  { ext: "pdf", label: "PDF" },
  { ext: "doc", label: "Word (doc)" },
  { ext: "docx", label: "Word (docx)" },
  { ext: "odt", label: "OpenDocument" },
  { ext: "rtf", label: "RTF" },
  { ext: "epub", label: "EPUB" },
  { ext: "txt", label: "متن ساده" },
];

const MAX_BYTES = 25 * 1024 * 1024;

function makeSlug(title: string, taken: string[]): string {
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[\s_/]+/g, "-")
    .replace(/[^\w\u0600-\u06FF-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  const seed = base || "book";
  let slug = seed;
  let index = 2;
  while (taken.includes(slug)) slug = `${seed}-${index++}`;
  return slug;
}

function makeId(): string {
  return `lib_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

function sizeLabel(bytes: number): string {
  if (!bytes) return "—";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} مگابایت`;
  return `${Math.max(1, Math.round(bytes / 1024))} کیلوبایت`;
}

function blankBook(): LibraryBook {
  return {
    id: makeId(),
    slug: "",
    title: { fa: "", en: "" },
    description: { fa: "", en: "" },
    author: "",
    price: undefined,
    paymentUrl: "",
    format: "",
    ext: "",
    sizeBytes: 0,
    storageKey: "",
    fileName: "",
    published: true,
    order: 0,
    createdAt: new Date().toISOString(),
  };
}

export function LibraryManager({
  data,
  update,
  save,
  saveErrorMessage,
}: {
  data: SiteContent;
  update: (patch: Partial<SiteContent>) => void;
  save: () => Promise<void>;
  saveErrorMessage?: string | null;
}) {
  const books = useMemo(() => data.library ?? [], [data.library]);
  const [selectedId, setSelectedId] = useState<string | null>(books[0]?.id ?? null);
  const selected = books.find((book) => book.id === selectedId) ?? null;
  const [draft, setDraft] = useState<LibraryBook | null>(null);
  const editing = draft;
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const fileInput = useRef<HTMLInputElement | null>(null);

  const open = (book: LibraryBook | null) => {
    setNotice("");
    setUploadError("");
    setSelectedId(book?.id ?? null);
    setDraft(book ? { ...book } : blankBook());
  };

  const set = <K extends keyof LibraryBook>(key: K, value: LibraryBook[K]) =>
    setDraft((current) => (current ? { ...current, [key]: value } : current));

  const commit = (list: LibraryBook[]) => update({ library: list });

  const handleUpload = async (file: File) => {
    if (!editing) return;
    setUploadError("");
    if (file.size > MAX_BYTES) {
      setUploadError("حجم فایل بیش از ۲۵ مگابایت است.");
      return;
    }
    setUploading(true);
    try {
      if (supabaseConfigured) {
        const uploaded = await uploadLibraryFile(editing.id, file);
        if (!uploaded.ok || !uploaded.file || !uploaded.storageKey) {
          setUploadError(
            uploaded.error === "unsupported_format"
              ? "این فرمت پشتیبانی نمی‌شود."
              : "آپلود انجام نشد؛ دوباره تلاش کنید.",
          );
          return;
        }
        const supabaseFile = uploaded.file;
        setDraft((current) =>
          current
            ? {
                ...current,
                storageKey: uploaded.storageKey as string,
                ext: supabaseFile.ext,
                format: supabaseFile.format,
                sizeBytes: supabaseFile.sizeBytes,
                fileName: supabaseFile.fileName,
              }
            : current,
        );
        setNotice("فایل آپلود شد؛ حالا «ذخیره» را بزنید.");
        return;
      }

      const form = new FormData();
      form.append("file", file);
      /* A replacement keeps the record's own object key, so the old file is
         overwritten instead of piling up orphans in the store. */
      if (editing.storageKey) form.append("bookId", editing.storageKey.split("/").pop()?.split(".")[0] ?? "");
      const response = await fetch("/api/admin/library", { method: "POST", body: form, credentials: "same-origin" });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; file?: { id: string; ext: string; format: string; sizeBytes: number; fileName: string }; error?: string; hint?: string }
        | null;
      if (!response.ok || !payload?.ok || !payload.file) {
        const reason =
          payload?.error === "media_read_only"
            ? "فضای ذخیرهٔ فایل روی این سرور پایدار نیست؛ برای آپلود، اتصال S3 لازم است."
            : payload?.error === "invalid_file_data"
              ? "فایل با فرمت اعلام‌شده هم‌خوان نیست."
              : payload?.error === "unsupported_format"
                ? "این فرمت پشتیبانی نمی‌شود."
                : "آپلود انجام نشد؛ دوباره تلاش کنید.";
        setUploadError(reason);
        return;
      }
      const f = payload.file;
      setDraft((current) =>
        current
          ? {
              ...current,
              storageKey: `private/library/${f.id}.${f.ext}`,
              ext: f.ext,
              format: f.format,
              sizeBytes: f.sizeBytes,
              fileName: f.fileName,
            }
          : current,
      );
      setNotice("فایل آپلود شد؛ حالا «ذخیره» را بزنید.");
    } catch {
      setUploadError("آپلود انجام نشد؛ اتصال را بررسی کنید.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const persist = async () => {
    if (!editing) return;
    const title = editing.title.fa.trim();
    if (!title) {
      setUploadError("عنوان کتاب را بنویسید.");
      return;
    }
    if (!editing.storageKey) {
      setUploadError("برای کتاب، یک فایل آپلود کنید.");
      return;
    }
    setUploadError("");
    setSaving(true);
    try {
      const slug = editing.slug.trim() || makeSlug(title, books.filter((book) => book.id !== editing.id).map((book) => book.slug));
      const price = editing.price && editing.price.fa > 0 ? { fa: editing.price.fa, en: editing.price.en || editing.price.fa } : undefined;
      const saved: LibraryBook = {
        ...editing,
        slug,
        title: { fa: title, en: editing.title.en.trim() || title },
        price,
        paymentUrl: price ? editing.paymentUrl?.trim() ?? "" : "",
      };
      const exists = books.some((book) => book.id === saved.id);
      commit(exists ? books.map((book) => (book.id === saved.id ? saved : book)) : [...books, saved]);
      setEditingState(saved);
      /* Content is only real once the document is written; the panel's own
         save button does that, and we trigger it here so a book is never
         "created" in memory and lost on the next reload. */
      await save();
      setNotice("ذخیره شد.");
    } catch {
      setUploadError("ذخیره تأیید نشد.");
    } finally {
      setSaving(false);
    }
  };

  const setEditingState = (book: LibraryBook) => {
    setSelectedId(book.id);
    setDraft({ ...book });
  };

  const remove = async (book: LibraryBook) => {
    if (!window.confirm(`«${book.title.fa}» از کتابخانه حذف شود؟`)) return;
    commit(books.filter((entry) => entry.id !== book.id));
    if (selectedId === book.id) {
      setSelectedId(null);
      setDraft(null);
    }
    /* The record goes with the next content save; the stored file can go now. */
    if (supabaseConfigured) {
      await deleteLibraryFiles(book.id).catch(() => undefined);
    } else {
      await fetch(`/api/admin/library?slug=${encodeURIComponent(book.slug)}&file=1`, {
        method: "DELETE",
        credentials: "same-origin",
      }).catch(() => undefined);
    }
    await save().catch(() => undefined);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[232px_minmax(0,1fr)] lg:items-start" dir="rtl">
      <TabRail
        label="کتاب‌های کتابخانه"
        title="کتابخانه"
        value={selectedId ?? "none"}
        onChange={(id) => open(books.find((book) => book.id === id) ?? null)}
        items={[
          ...books.map((book) => ({
            id: book.id,
            label: book.title.fa || "بدون عنوان",
            icon: <BookOpen className="h-[15px] w-[15px]" />,
            count: undefined,
            tone: book.price && book.price.fa > 0 ? ("warn" as const) : ("ok" as const),
          })),
        ]}
        footer={
          <button
            type="button"
            onClick={() => open(null)}
            className="flex w-full items-center gap-1.5 rounded-md px-1.5 py-1 text-start text-[11px] font-medium text-[#2c6b4f] transition-colors hover:bg-white/70"
          >
            <Plus className="h-3 w-3 shrink-0" />
            کتاب تازه
          </button>
        }
      />

      <section className="min-w-0 rounded-2xl border border-[#e3e8ef] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        {!editing ? (
          <div className="flex flex-col items-start gap-3 py-6">
            <BookOpen className="h-6 w-6 text-[#8a97a6]" />
            <p className="text-sm text-foreground">کتابی انتخاب نشده است.</p>
            <p className="max-w-md text-[12px] leading-6 text-muted">
              از ستون کنار یک کتاب را باز کنید یا «کتاب تازه» را بزنید. کتاب‌های رایگان برای همه
              قابل دانلودند؛ برای کتاب فروشی، قیمت و لینک پرداخت را همین‌جا وارد کنید.
            </p>
            <Button type="button" onClick={() => open(null)}>
              <Plus className="h-4 w-4" /> کتاب تازه
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eef1f5] pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#eef4f1] text-[#2c6b4f]">
                  <BookOpen className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    {books.some((book) => book.id === editing.id) ? "ویرایش کتاب" : "کتاب تازه"}
                  </h2>
                  <p className="text-[11px] text-muted">
                    {editing.price && editing.price.fa > 0 ? "فروشی" : "رایگان"}
                    {editing.ext ? ` · ${editing.ext.toUpperCase()}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {editing.storageKey && (supabaseConfigured ? (
                  <button
                    type="button"
                    onClick={() => void openLibraryBook(editing.id, editing)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#e3e8ef] px-2.5 py-1.5 text-[11px] text-foreground-secondary hover:bg-[#f9fafb]"
                  >
                    <Download className="h-3 w-3" /> مشاهدهٔ فایل
                  </button>
                ) : (
                  <a
                    href={`/api/academy/library/${encodeURIComponent(editing.slug || "draft")}/file?view=1`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#e3e8ef] px-2.5 py-1.5 text-[11px] text-foreground-secondary hover:bg-[#f9fafb]"
                  >
                    <Download className="h-3 w-3" /> مشاهدهٔ فایل
                  </a>
                ))}
                {books.some((book) => book.id === editing.id) && (
                  <button
                    type="button"
                    onClick={() => void remove(editing)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-[11px] text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3 w-3" /> حذف
                  </button>
                )}
              </div>
            </header>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="عنوان کتاب">
                <Input value={editing.title.fa} onChange={(event) => set("title", { ...editing.title, fa: event.target.value })} placeholder="مثلاً: مبانی طراحی پترن" />
              </Field>
              <Field label="نویسنده / مدرس" hint="خالی = مدرس آتلیه">
                <Input value={editing.author ?? ""} onChange={(event) => set("author", event.target.value)} placeholder="راضیه خیری‌پور" />
              </Field>
              <Field label="توضیح کوتاه" className="sm:col-span-2">
                <Input value={editing.description.fa} onChange={(event) => set("description", { ...editing.description, fa: event.target.value })} placeholder="یک یا دو جمله برای قفسه" />
              </Field>
            </div>

            {/* ── فایل ── */}
            <div className="rounded-xl border border-[#e3e8ef] bg-[#fbfcfd] p-3">
              <p className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-foreground">
                <FileText className="h-3.5 w-3.5 text-[#2c6b4f]" /> فایل کتاب
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInput}
                  type="file"
                  accept={FORMATS.map((format) => `.${format.ext}`).join(",")}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void handleUpload(file);
                  }}
                  className="hidden"
                />
                <Button type="button" variant="outline" onClick={() => fileInput.current?.click()} disabled={uploading}>
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  {editing.storageKey ? "جایگزینی فایل" : "انتخاب فایل"}
                </Button>
                {editing.storageKey ? (
                  <span className="text-[11px] text-foreground-secondary">
                    {editing.fileName || `کتاب.${editing.ext}`} · {sizeLabel(editing.sizeBytes)}
                  </span>
                ) : (
                  <span className="text-[11px] text-muted">PDF، Word، EPUB، RTF یا متن — تا ۲۵ مگابایت</span>
                )}
              </div>
              <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
                فایل در فضای خصوصی ذخیره می‌شود: کتاب رایگان برای همه و کتاب فروشی فقط پس از
                تأیید پرداخت دانلود می‌شود.
              </p>
            </div>

            {/* ── قیمت ── */}
            <div className="rounded-xl border border-[#e3e8ef] bg-[#fbfcfd] p-3">
              <p className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-foreground">
                <Wallet className="h-3.5 w-3.5 text-[#2c6b4f]" /> قیمت و پرداخت
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="قیمت (تومان) — خالی = رایگان">
                  <Input
                    type="number"
                    min={0}
                    dir="ltr"
                    placeholder="0"
                    value={editing.price?.fa ?? ""}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      set("price", value > 0 ? { fa: value, en: editing.price?.en ?? value } : undefined);
                    }}
                  />
                </Field>
                <Field label="لینک پرداخت (اختیاری)">
                  <Input
                    dir="ltr"
                    value={editing.paymentUrl ?? ""}
                    placeholder="https://zarinp.al/@rosie"
                    onChange={(event) => set("paymentUrl", event.target.value)}
                    disabled={!editing.price}
                  />
                </Field>
              </div>
              <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
                قیمت خالی یعنی رایگان و بدون هیچ درخواست پولی. اگر قیمت دارید و لینک خالی باشد،
                درگاه عمومی یا تأیید دستی مدیر استفاده می‌شود.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="اسلاگ URL">
                <Input dir="ltr" value={editing.slug} placeholder="auto" onChange={(event) => set("slug", event.target.value.replace(/[^a-z0-9-]/gi, "-").toLowerCase())} />
              </Field>
              <Field label="ترتیب در قفسه">
                <Input
                  type="number"
                  dir="ltr"
                  value={editing.order}
                  onChange={(event) => set("order", Number(event.target.value) || 0)}
                />
              </Field>
              <Field label="وضعیت">
                <Select
                  value={editing.published ? "published" : "draft"}
                  onChange={(event) => set("published", event.target.value === "published")}
                >
                  <option value="published">روی قفسه</option>
                  <option value="draft">پیش‌نویس (دیده نمی‌شود)</option>
                </Select>
              </Field>
            </div>

            {uploadError && <p className="text-[12px] text-red-600">{uploadError}</p>}
            {notice && !uploadError && <p className="text-[12px] text-[#2c6b4f]">{notice}</p>}
            {saveErrorMessage && <p className="text-[12px] text-red-600">{saveErrorMessage}</p>}

            <div className="flex items-center gap-2 border-t border-[#eef1f5] pt-3">
              <Button type="button" onClick={() => void persist()} disabled={saving || uploading}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronRight className="h-4 w-4" />}
                ذخیرهٔ کتاب
              </Button>
              <span className="text-[11px] text-muted">کتاب بلافاصله روی صفحهٔ آکادمی قرار می‌گیرد.</span>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
