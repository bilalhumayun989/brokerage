import { api } from "../api";
import type { AdminUser } from "../types";
export const fetchAdminUsers = () => api<AdminUser[]>("users");
export const reviewUser = (id: string, status: string) =>
  api<void>("review", { id, status });
export const archiveAdminUser = (id: string) => api<void>("deleteUser", { id });
export const restoreAdminUser = (id: string) => api<void>("restoreUser", { id });
export const purgeAdminUser = (id: string) => api<void>("purgeUser", { id });
