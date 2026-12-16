import { AppFailure } from "./error-mapper";

export async function api<T>(action: string, body: object = {}): Promise<T> {
  const response = await fetch("/api/brokery", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, action }),
  });
  if (response.status === 401 && location.pathname !== "/login")
    location.replace("/login");
  const result = await response.json();
  if (!response.ok) throw new AppFailure(result.error);
  return result;
}
