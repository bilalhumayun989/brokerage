import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import type { ReactNode } from "react";
import { AuthGate } from "@/components/auth-gate";

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  return <AuthGate email={user.email} name={user.name} role={user.role} status={user.status}>{children}</AuthGate>;
}
