import { api } from "../api";
import type { AdminUser } from "../types";
export const fetchAdminUsers = () => api<AdminUser[]>("users");
export const reviewUser = (id: string, status: string) =>
  api<void>("review", { id, status });
export const deleteAdminUser = (id: string) => api<void>("deleteUser", { id });
