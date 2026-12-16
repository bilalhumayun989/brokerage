import { redirect } from "next/navigation";

import { currentUser } from "@/lib/session";

export default async function RootPage() {
  redirect((await currentUser()) ? "/entry" : "/login");
}
