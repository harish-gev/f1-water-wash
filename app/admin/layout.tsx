import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getAdminSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: {
    default: "Operator Dashboard",
    template: "%s · F1 Operator",
  },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/admin-login");
  return <>{children}</>;
}
