import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");

test("academy and portfolio management tabs are removed from desktop, mobile, and dashboard navigation", () => {
  const admin = read("src/components/admin/AdminApp.tsx");
  const mobile = read("src/components/admin/MobileAdminNav.tsx");
  const dashboard = read("src/components/admin/OverviewDashboard.tsx");

  assert.doesNotMatch(admin, /id: "education"|id: "portfolios"/);
  assert.doesNotMatch(admin, /section === "education"|section === "portfolios"/);
  assert.doesNotMatch(admin, /AcademyManager|PortfoliosManager/);
  assert.doesNotMatch(mobile, /id: "education"|id: "portfolios"|label: "آکادمی"|label: "پورتفولیو"/);
  assert.doesNotMatch(dashboard, /مدیریت آکادمی|مدیریت پورتفولیو|وضعیت آکادمی|وضعیت پورتفولیو/);
  assert.doesNotMatch(dashboard, /setSection\("education"\)|setSection\("portfolios"\)/);
});

test("page appearance settings and saved academy/portfolio data remain intact", () => {
  const pageManager = read("src/components/admin/PagesManager.tsx");
  const types = read("src/lib/types.ts");
  const admin = read("src/components/admin/AdminApp.tsx");

  assert.match(pageManager, /id: "portfolio"/);
  assert.match(pageManager, /id: "academy"/);
  assert.match(types, /education:\s*EducationItem\[\]/);
  assert.match(types, /portfolios:\s*Portfolio\[\]/);
  assert.match(admin, /const save = async \(\)/);
  assert.match(admin, /body: JSON\.stringify\(savedSnapshot\)/);
});
