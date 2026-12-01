import { allowPublic, tooMany } from "@/lib/guard";
import { clientIp } from "@/lib/netkey";
import { status } from "@/lib/server/budget";
import { getStore } from "@/lib/server/store";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/* GET /api/budget — whether live model calls are on, today's spend against the daily budget (UTC), and runs left for your network. */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "budget", 60, 1200))) return tooMany();
  const s = await status(clientIp(request));
  return NextResponse.json(s, { headers: { "cache-control": "no-store" } });
}
