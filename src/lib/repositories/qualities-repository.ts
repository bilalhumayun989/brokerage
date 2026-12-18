import { api } from "../api";
import type { Quality } from "../types";

type QualityRow = { id: string; name: string };

export async function fetchQualities(): Promise<Quality[]> {
  return api<Quality[]>("qualities");
}

export async function addQuality(name: string): Promise<Quality> {
  return api<QualityRow>("addQuality", { name });
}
