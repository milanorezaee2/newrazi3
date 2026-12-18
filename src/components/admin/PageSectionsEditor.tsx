"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Input, Textarea } from "@/components/ui/Input";
import {
  SECTION_LABELS,
  localizedCopy,
  type PageKey,
  type PageSectionCopy,
  type PageSectionItem,
  type PageSectionSetting,
} from "@/lib/page-settings";
import { blueprintFor, type RowField, type SectionBlueprint, type SectionField } from "@/lib/page-section-content";
import { cn } from "@/lib/utils";

/**
 * Section content editor for «مدیریت صفحه‌ها».
 *
 * Every public section is listed in render order with its own controls:
 * heading copy (eyebrow / title / description, both languages) and, for the
 * sections built from a list, the rows themselves. Sections that are only a
 * toggle show that fact instead of pretending to have copy.
 */

/* Persian only. The English copy stays stored and still renders on /en pages —
   it is simply not offered as an editable box here any more. */
const FIELD_LABELS: Record<keyof PageSectionCopy, { fa: string; en: string }> = {
  eyebrowFa: { fa: "بالانویس", en: "Eyebrow" },
  eyebrowEn: { fa: "بالانویس", en: "Eyebrow" },
  titleFa: { fa: "عنوان", en: "Title" },
  titleEn: { fa: "عنوان", en: "Title" },
  descriptionFa: { fa: "توضیح", en: "Description" },
  descriptionEn: { fa: "توضیح", en: "Description" },
};

const FIELD_HINT: Record<string, string> = {
  eyebrowFa: "بالای عنوان، کوتاه",
  eyebrowEn: "Above the title",
  titleFa: "سرتیتر اصلی بخش",
  titleEn: "Section headline",
  descriptionFa: "یک تا دو جمله",
  descriptionEn: "One or two sentences",
};

function makeItemId() {
  return `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
}

/* ──────────────────────────────────────────────────────────────
   Copy fields
   ────────────────────────────────────────────────────────────── */

function CopyFields({
  fields,
  value,
  builtIn,
  onChange,
}: {
  fields: SectionField[];
  value: PageSectionCopy;
  builtIn: PageSectionCopy;
  onChange: (next: PageSectionCopy) => void;
}) {
  /* Only the Persian half of each pair has an input now. */
  const pairs = fields.map((group) => ({ fa: `${group}Fa` as keyof PageSectionCopy }));

  const set = (field: keyof PageSectionCopy, text: string) => {
    const next = { ...value };
    if (text.trim()) next[field] = text;
    else delete next[field];
    onChange(next);
  };

  return (
    <div className="space-y-3">
      {pairs.map(({ fa }) => (
        <div key={fa} className="space-y-2.5">
          {([fa] as (keyof PageSectionCopy)[]).map((field) => {
            const current = value[field] ?? "";
            const shipped = builtIn[field] ?? "";
            const overridden = Boolean(value[field]);
            const long = field.startsWith("description");
            return (
              <label key={field} className="block">
                <span className="mb-1 flex items-center gap-1.5 text-[10.5px] font-medium text-foreground-secondary">
                  {FIELD_LABELS[field].fa}
                  {overridden && (
                    <span className="rounded bg-[#eef3ee] px-1 py-0.5 text-[9px] font-semibold text-[#55643a]">
                      تغییر‌یافته
                    </span>
                  )}
                  {!overridden && shipped && (
                    <span className="text-[9px] font-normal text-muted">پیش‌فرض</span>
                  )}
                  {overridden && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = { ...value };
                        delete next[field];
                        onChange(next);
                      }}
                      title="بازگشت به متن پیش‌فرض"
                      aria-label={`بازگشت ${FIELD_LABELS[field].fa} به متن پیش‌فرض`}
                      className="mr-auto rounded p-0.5 text-muted transition-colors hover:bg-[#f3f4f6] hover:text-foreground"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                    </button>
                  )}
                </span>
                {long ? (
                  <Textarea
                    rows={2}
                    dir="rtl"
                    value={current}
                    placeholder={shipped || FIELD_HINT[field]}
                    onChange={(event) => set(field, event.target.value)}
                    className="text-[12px]"
                  />
                ) : (
                  <Input
                    dir="rtl"
                    value={current}
                    placeholder={shipped || FIELD_HINT[field]}
                    onChange={(event) => set(field, event.target.value)}
                    className="text-[12px]"
                  />
                )}
              </label>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   Row editor (for list sections)
   ────────────────────────────────────────────────────────────── */

function ItemFields({
  item,
  fields,
  index,
  total,
  onChange,
  onRemove,
  onMove,
}: {
  item: PageSectionItem;
  /** Which inputs this row uses — trust rows have titles only. */
  fields: RowField[];
  index: number;
  total: number;
  onChange: (next: PageSectionItem) => void;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
}) {
  /* One input per row field: Persian only. English row text stays stored. */
  const pair = (faKey: "titleFa" | "textFa" | "metaFa") => (
    <div>
      <Input
        dir="rtl"
        value={item[faKey] ?? ""}
        placeholder={faKey === "titleFa" ? "عنوان ردیف" : faKey === "textFa" ? "توضیح" : "برچسب کوتاه"}
        onChange={(event) => onChange({ ...item, [faKey]: event.target.value })}
        className="text-[12px]"
      />
    </div>
  );

  return (
    <div className="rounded-lg border border-[#e9edf2] bg-white p-2.5">
      <div className="mb-2 flex items-center gap-1.5">
        <span className="flex h-5 min-w-5 items-center justify-center rounded bg-[#f3f4f6] px-1 text-[10px] font-bold tabular-nums text-foreground-secondary">
          {index + 1}
        </span>
        {fields.includes("icon") && (
          <Input
            dir="rtl"
            value={item.icon ?? ""}
            placeholder="نماد"
            maxLength={4}
            onChange={(event) => onChange({ ...item, icon: event.target.value })}
            className="h-6 w-14 px-1 text-center text-[12px]"
            aria-label="نماد یا ایموجی"
          />
        )}
        <span className="truncate text-[10.5px] text-muted">{item.titleFa}</span>
        <div className="mr-auto flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            aria-label="بالا"
            className="flex h-5 w-5 items-center justify-center rounded text-muted hover:bg-[#f3f4f6] disabled:opacity-25"
          >
            <ChevronUp className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onMove(1)}
            disabled={index === total - 1}
            aria-label="پایین"
            className="flex h-5 w-5 items-center justify-center rounded text-muted hover:bg-[#f3f4f6] disabled:opacity-25"
          >
            <ChevronDown className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            aria-label="حذف ردیف"
            className="flex h-5 w-5 items-center justify-center rounded text-[#c9564a] hover:bg-[#fbf0ee]"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>
      <div className="space-y-2">
        {fields.includes("title") && pair("titleFa")}
        {fields.includes("text") && pair("textFa")}
        {fields.includes("meta") && pair("metaFa")}
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   One section row
   ────────────────────────────────────────────────────────────── */

function SectionEditor({
  page,
  liveCards,
  index,
  total,
  blueprint,
  section,
  onChange,
  onToggle,
  onMove,
  onReset,
}: {
  page: PageKey;
  /** Real number of cards the toggle would hide, when known. */
  liveCards?: number;
  index: number;
  total: number;
  blueprint: SectionBlueprint;
  section: PageSectionSetting;
  onChange: (patch: Partial<PageSectionSetting>) => void;
  onToggle: () => void;
  onMove: (direction: -1 | 1) => void;
  onReset: () => void;
}) {
  const [open, setOpen] = useState(false);
  const items = section.items;
  const rows = items ?? blueprint.items ?? [];
  const copy = section.copy ?? {};
  /* Row title comes from the section vocabulary, then the live heading text. */
  const sectionLabel =
    SECTION_LABELS[page].find((entry) => entry.id === blueprint.id)?.labelFa ?? blueprint.id;
  const headingTitle = localizedCopy(copy, "title", "fa", blueprint.copy.titleFa ?? "");
  const rowFields: RowField[] = blueprint.rowFields ?? ["icon", "title", "text", "meta"];
  /* A toggle-only section has nothing to edit, so its row is not expandable. */
  const expandable = blueprint.kind !== "toggle";
  const overriddenFields = Object.keys(copy).length;
  const customised = overriddenFields > 0 || items !== undefined;

  const setItem = (id: string, next: PageSectionItem) => {
    const list = rows.map((row) => ((row as PageSectionItem).id === id ? next : (row as PageSectionItem)));
    onChange({ items: list });
  };

  const removeItem = (id: string) => {
    onChange({ items: rows.map((row) => row as PageSectionItem).filter((row) => row.id !== id) });
  };

  const moveItem = (id: string, direction: -1 | 1) => {
    const list = rows.map((row) => row as PageSectionItem);
    const from = list.findIndex((row) => row.id === id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= list.length) return;
    [list[from], list[to]] = [list[to], list[from]];
    onChange({ items: list });
  };

  const addItem = () => {
    const list = rows.map((row) => row as PageSectionItem);
    onChange({
      items: [
        ...list,
        { id: makeItemId(), titleFa: `ردیف ${list.length + 1}`, titleEn: "", textFa: "", textEn: "" },
      ],
    });
  };

  return (
    <li className={cn("border-b border-[#f2f4f7] last:border-b-0", !section.visible && "bg-[#fbfbfc]")}>
      {/* سربرگ ردیف */}
      <div className="flex items-center gap-2 px-4 py-2.5">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#f3f4f6] text-[10px] font-bold tabular-nums text-foreground-secondary">
          {index + 1}
        </span>

        <button
          type="button"
          onClick={() => expandable && setOpen((value) => !value)}
          aria-expanded={expandable ? open : undefined}
          disabled={!expandable}
          className={cn(
            "flex min-w-0 flex-1 items-center gap-2 text-start",
            !expandable && "cursor-default",
          )}
        >
          <span className="min-w-0 flex-1">
            <span className={cn("flex items-center gap-1.5 text-[12.5px] font-medium", section.visible ? "text-foreground" : "text-muted")}>
              <span className="truncate">{sectionLabel}</span>
              {headingTitle && (
                <span className="truncate text-[10.5px] font-normal text-muted">— {headingTitle}</span>
              )}
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[9.5px] text-muted">
              <span className="font-mono" dir="ltr">{section.id}</span>
              <span className="text-muted/40">·</span>
              <span>
                {blueprint.kind === "toggle"
                  ? "فقط نمایش/پنهان"
                  : blueprint.kind === "copy+list"
                    ? `${blueprint.fields.length} متن · ${rows.length.toLocaleString("fa-IR")} ردیف`
                    : `${blueprint.fields.length} متن`}
              </span>
              {blueprint.impact && (
                <span className="text-[9px] text-muted/80">
                  {liveCards !== undefined && `${liveCards.toLocaleString("fa-IR")} `}
                  {liveCards !== undefined ? "کارت" : blueprint.impact.labelFa}
                </span>
              )}
            </span>
          </span>
          {expandable && (
            <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 text-muted transition-transform", open && "rotate-180")} />
          )}
        </button>

        {/* اقدام‌های سریع */}
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => {
              /* Hiding the catalogue removes content the panel cannot preview. */
              if (section.visible && blueprint.dangerousOff && !confirm(blueprint.dangerousOff)) return;
              onToggle();
            }}
            title={
              section.visible
                ? blueprint.impact
                  ? `پنهان کردن: ${liveCards !== undefined ? `${liveCards.toLocaleString("fa-IR")} کارت` : blueprint.impact.labelFa}`
                  : "پنهان کردن بخش"
                : "نمایان کردن بخش"
            }
            aria-label={section.visible ? "پنهان کردن بخش" : "نمایان کردن بخش"}
            className={cn(
              "flex h-6 w-6 items-center justify-center rounded transition-colors",
              section.visible ? "text-[#6d7f4b] hover:bg-[#eef3ee]" : "text-muted hover:bg-[#f3f4f6]",
            )}
          >
            {section.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            aria-label="بالا"
            className="flex h-6 w-6 items-center justify-center rounded text-muted hover:bg-[#f3f4f6] disabled:opacity-25"
          >
            <ChevronUp className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onMove(1)}
            disabled={index === total - 1}
            aria-label="پایین"
            className="flex h-6 w-6 items-center justify-center rounded text-muted hover:bg-[#f3f4f6] disabled:opacity-25"
          >
            <ChevronDown className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* بدنه */}
      {open && (
        <div className="space-y-3 border-t border-[#f2f4f7] bg-[#fcfcfd] px-4 py-3.5">
          <p className="text-[10.5px] leading-relaxed text-muted">{blueprint.noteFa}</p>

          {blueprint.kind !== "toggle" && (
            <CopyFields
              fields={blueprint.fields}
              value={copy}
              builtIn={blueprint.copy}
              onChange={(next) => onChange({ copy: next })}
            />
          )}

          {blueprint.kind === "copy+list" && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-semibold text-foreground-secondary">
                  ردیف‌های این بخش
                  <span className="mr-1 font-normal text-muted">({rows.length.toLocaleString("fa-IR")})</span>
                </span>
                <button
                  type="button"
                  onClick={addItem}
                  className="inline-flex items-center gap-1 rounded-md border border-[#d9dee6] bg-white px-2 py-1 text-[10px] font-semibold text-foreground transition-colors hover:border-[#4c5fa8] hover:text-[#3b4a8a]"
                >
                  <Plus className="h-2.5 w-2.5" />
                  افزودن ردیف
                </button>
              </div>
              {rows.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#d9dee6] bg-white px-3 py-4 text-center text-[10.5px] text-muted">
                  ردیفی وجود ندارد — این بخش روی سایت خالی می‌ماند.
                </p>
              ) : (
                <div className="space-y-2">
                  {rows.map((row, i) => (
                    <ItemFields
                      key={(row as PageSectionItem).id}
                      item={row as PageSectionItem}
                      fields={rowFields}
                      index={i}
                      total={rows.length}
                      onChange={(next) => setItem((row as PageSectionItem).id, next)}
                      onRemove={() => removeItem((row as PageSectionItem).id)}
                      onMove={(direction) => moveItem((row as PageSectionItem).id, direction)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {customised && (
            <button
              type="button"
              onClick={() => {
                onReset();
                setOpen(false);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-[#e3e8ef] bg-white px-2 py-1 text-[10px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              بازگرداندن این بخش به متن پیش‌فرض
            </button>
          )}
        </div>
      )}
    </li>
  );
}

/* ──────────────────────────────────────────────────────────────
   Main
   ────────────────────────────────────────────────────────────── */

export function PageSectionsEditor({
  page,
  sections,
  onChange,
  onShowAll,
  impacts,
}: {
  page: PageKey;
  sections: PageSectionSetting[];
  onChange: (sections: PageSectionSetting[]) => void;
  onShowAll: () => void;
  /** Live card counts per section id, when the toggle removes more than a heading. */
  impacts?: Record<string, number>;
}) {
  const hidden = sections.filter((section) => !section.visible).length;

  const patch = (id: string, next: Partial<PageSectionSetting>) => {
    onChange(sections.map((section) => (section.id === id ? { ...section, ...next } : section)));
  };

  const move = (id: string, direction: -1 | 1) => {
    const index = sections.findIndex((section) => section.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= sections.length) return;
    const list = [...sections];
    [list[index], list[target]] = [list[target], list[index]];
    onChange(list);
  };

  return (
    <div className="space-y-3">
      {/* خلاصه */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-[#e3e8ef] bg-[#fafbfc] px-3 py-2 text-[11px] text-muted">
        <span className="font-semibold text-foreground">
          {sections.length.toLocaleString("fa-IR")} بخش
        </span>
        <span>·</span>
        <span>{hidden > 0 ? `${hidden.toLocaleString("fa-IR")} پنهان` : "همه نمایان"}</span>
        <span className="text-muted/50">·</span>
        <span>ترتیب ردیف‌ها همان ترتیب صفحه است</span>
        <button
          type="button"
          onClick={onShowAll}
          className="mr-auto inline-flex items-center gap-1 rounded-md border border-[#e3e8ef] bg-white px-2 py-1 text-[10.5px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
        >
          <Eye className="h-3 w-3" />
          نمایش همه
        </button>
      </div>

      <ul className="overflow-hidden rounded-xl border border-[#e3e8ef] bg-white">
        {sections.map((section, index) => {
          const blueprint = blueprintFor(page, section.id);
          if (!blueprint) return null;
          return (
            <SectionEditor
              key={section.id}
              page={page}
              liveCards={impacts?.[section.id]}
              index={index}
              total={sections.length}
              blueprint={blueprint}
              section={section}
              onChange={(next) => patch(section.id, next)}
              onToggle={() => patch(section.id, { visible: !section.visible })}
              onMove={(direction) => move(section.id, direction)}
              onReset={() => patch(section.id, { copy: undefined, items: undefined })}
            />
          );
        })}
      </ul>
    </div>
  );
}
