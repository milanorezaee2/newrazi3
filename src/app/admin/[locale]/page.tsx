import type { Metadata } from "next";
import { AdminApp } from "@/components/admin/AdminApp";
import { ADMIN_LOGIN_DISABLED } from "@/lib/admin-access";

export const metadata: Metadata = {
  title: "پنل مدیریت · آتلیه رزی",
  robots: { index: false },
};

export default function AdminPage() {
  /* Resolved on the server so the client hydrates the exact same tree. */
  return <AdminApp loginDisabled={ADMIN_LOGIN_DISABLED} />;
}
