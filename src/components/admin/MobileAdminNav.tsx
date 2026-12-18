"use client";

import { BookOpen, GalleryHorizontalEnd, Inbox, LayoutDashboard, Menu, Save, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";

type NavItem = {
  id: string;
  label: string;
  icon: React.ReactNode;
};

/** Mobile bottom navigation for the admin console (< lg breakpoint). */
export function MobileAdminNav({
  activeSection,
  onSelect,
  onOpenMenu,
  dirty,
  saving,
  onSave,
}: {
  activeSection: string;
  onSelect: (id: string) => void;
  onOpenMenu: () => void;
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
}) {
  const primary: NavItem[] = [
    { id: "dashboard", label: "داشبورد", icon: <LayoutDashboard className="h-[22px] w-[22px]" /> },
    { id: "intake", label: "ورودی‌ها", icon: <Inbox className="h-[22px] w-[22px]" /> },
    { id: "education", label: "آکادمی", icon: <BookOpen className="h-[22px] w-[22px]" /> },
    { id: "portfolios", label: "پورتفولیو", icon: <GalleryHorizontalEnd className="h-[22px] w-[22px]" /> },
    { id: "contact", label: "Social", icon: <Share2 className="h-[22px] w-[22px]" /> },
  ];

  const isActive = (id: string) => activeSection === id;
  const moreActive = !primary.some((item) => item.id === activeSection);

  return (
    <>
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#e3e8ef] bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] lg:hidden"
        aria-label="منوی مدیریت موبایل"
      >
        <div className="flex items-stretch h-[58px]">
          {primary.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={cn(
                "relative flex flex-1 flex-col items-center justify-center gap-0.5 py-2 transition-colors",
                isActive(item.id) ? "text-accent" : "text-foreground-secondary hover:text-foreground",
              )}
              aria-current={isActive(item.id) ? "page" : undefined}
            >
              {/* نشانگر فعال */}
              {isActive(item.id) && (
                <span className="absolute top-0 inset-x-4 h-0.5 rounded-b-full bg-accent" />
              )}
              {item.icon}
              <span className="text-[9.5px] font-medium leading-none">{item.label}</span>
            </button>
          ))}

          {/* دکمه بیشتر */}
          <button
            type="button"
            onClick={onOpenMenu}
            className={cn(
              "relative flex flex-1 flex-col items-center justify-center gap-0.5 py-2 transition-colors",
              moreActive ? "text-accent" : "text-foreground-secondary hover:text-foreground",
            )}
            aria-label="سایر بخش‌ها"
            aria-haspopup="true"
          >
            {moreActive && (
              <span className="absolute top-0 inset-x-4 h-0.5 rounded-b-full bg-accent" />
            )}
            <Menu className="h-[22px] w-[22px]" />
            <span className="text-[9.5px] font-medium leading-none">بیشتر</span>
          </button>
        </div>
      </nav>

      {/* دکمه شناور ذخیره */}
      {dirty && (
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          aria-label={saving ? "در حال ذخیره تغییرات" : "ذخیره تغییرات"}
          aria-busy={saving}
          className={cn(
            "fixed bottom-[calc(70px+env(safe-area-inset-bottom))] left-4 z-30",
            "flex min-h-[48px] items-center gap-2 rounded-2xl px-5 py-3",
            "bg-[#141921] text-sm font-semibold text-white",
            "shadow-[0_4px_20px_rgba(0,0,0,0.25)]",
            "transition-all active:scale-95 disabled:opacity-60",
            "lg:hidden",
          )}
        >
          <Save className="h-4 w-4" />
          {saving ? "در حال ذخیره…" : "ذخیره تغییرات"}
        </button>
      )}

      {/* فضای خالی برای جلوگیری از پوشاندن محتوا */}
      <div
        className="h-[calc(58px+env(safe-area-inset-bottom))] shrink-0 lg:hidden"
        aria-hidden="true"
      />
    </>
  );
}
