import { api } from "../api";
export interface AccountAccess {
  role: string;
  status: string;
}
export const fetchCurrentAccess = () => api<AccountAccess>("access");
export const signIn = (email: string, password: string) =>
  api<void>("login", { email, password });
export const signUp = (email: string, password: string) =>
  api<void>("register", { email, password });
export const verifyEmail = (token: string) =>
  api<{ message: string }>("verifyEmail", { token });
export async function signOut() {
  await api<void>("logout");
  window.location.replace("/login");
}
export const requestPasswordReset = (email: string) =>
  api<void>("reset", { email });
export const updatePassword = (password: string) =>
  api<void>("password", { password, token: location.hash.slice(1) });
