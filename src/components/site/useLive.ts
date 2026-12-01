"use client";

import type { ModelList } from "@/lib/bench/types";
import type { Limits } from "@/lib/server/budget";
import { useJson } from "@/lib/useJson";

export type ModelsAnswer = ModelList & { live: boolean; limits: Limits };

/** The allowlisted models with live prices, whether live calls are configured, and the bench limits (/api/models). */
export function useModels() {
  return useJson<ModelsAnswer>("/api/models", 5 * 60_000);
}
