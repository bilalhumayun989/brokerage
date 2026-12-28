import { api } from "../api";
export interface AccountAccess {
  role: string;
  status: string;
}
export const fetchCurrentAccess = () => api<AccountAccess>("access");
export const signIn = (email: string, password: string) =>
  api<void>("login", { email, password });
export const signUp = (name: string, email: string, password: string) =>
  api<void>("register", { name, email, password });
/** @deprecated Email verification has been removed; new accounts await admin approval. */
export const verifyEmail = (_token: string): Promise<{ message: string }> =>
  Promise.reject(new Error("Email verification has been removed."));
export async function signOut() {
  await api<void>("logout");
  window.location.replace("/login");
}
export const requestPasswordReset = (email: string) =>
  api<void>("reset", { email });
export const updatePassword = (password: string) =>
  api<void>("password", { password, token: location.hash.slice(1) });
