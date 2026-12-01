import { allowPublic, tooMany } from "@/lib/guard";
import { registryView } from "@/lib/server/registry";
import { fail, ok } from "@/lib/server/respond";
import { getStore } from "@/lib/server/store";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/* GET /api/runs — every ThrevaRunRegistry event since deployment, folded into runs (with re-checks) and picks (with supersede chains). */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "runs", 30, 900))) return tooMany();
  try {
    return ok(await registryView(), 15);
  } catch (e) {
    return fail(e);
  }
}
