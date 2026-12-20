import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");

test("portfolio and academy content managers are restored alongside the page settings manager", () => {
  const admin = read("src/components/admin/AdminApp.tsx");
  const mobile = read("src/components/admin/MobileAdminNav.tsx");
  const dashboard = read("src/components/admin/OverviewDashboard.tsx");

  assert.match(admin, /import \{ PortfoliosManager \}/);
  assert.match(admin, /import \{ AcademyManager \}/);
  assert.match(admin, /id: "education"[\s\S]*label: "آکادمی"/);
  assert.match(admin, /id: "portfolios"[\s\S]*label: "پورتفولیو"/);
  assert.match(admin, /section === "education"/);
  assert.match(admin, /section === "portfolios"/);
  assert.match(admin, /id: "pages"[\s\S]*label: "مدیریت صفحه‌ها"/);
  assert.match(admin, /section === "pages" &&/);
  assert.match(admin, /<PagesManager[\s\S]*openAdminSection=\{setSection\}/);
  assert.match(mobile, /id: "education", label: "آکادمی"/);
  assert.match(mobile, /id: "portfolios", label: "پورتفولیو"/);
  assert.match(dashboard, /section: "education"/);
  assert.match(dashboard, /section: "portfolios"/);
});

test("page appearance settings and saved academy/portfolio data remain intact", () => {
  const pageManager = read("src/components/admin/PagesManager.tsx");
  const types = read("src/lib/types.ts");
  const admin = read("src/components/admin/AdminApp.tsx");

  assert.match(pageManager, /const \[page, setPage\] = useState<PageKey>/);
  assert.match(pageManager, /id: "portfolio"/);
  assert.match(pageManager, /id: "academy"/);
  assert.match(types, /education:\s*EducationItem\[\]/);
  assert.match(types, /portfolios:\s*Portfolio\[\]/);
  assert.match(admin, /const save = async \(\)/);
  assert.match(admin, /body: JSON\.stringify\(savedSnapshot\)/);
});
