import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import LoginForm from "./login-form";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to manage parties, bag entries, and brokerage summaries.",
  robots: { index: false, follow: false },
};

export default async function LoginPage() {
  if (await currentUser()) redirect("/entry");
  return <LoginForm />;
}
