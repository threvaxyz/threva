import { allowPublic, tooMany } from "@/lib/guard";
import { liveConfigured, limits } from "@/lib/server/budget";
import { getModels } from "@/lib/server/models";
import { ok } from "@/lib/server/respond";
import { getStore } from "@/lib/server/store";

export const dynamic = "force-dynamic";

/* GET /api/models — the allowlisted models with live per-token prices from OpenRouter's public list, the fetch time, and the bench limits. */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "models", 60, 1200))) return tooMany();
  const list = await getModels();
  return ok({ ...list, live: liveConfigured(), limits: limits() }, 60);
}
