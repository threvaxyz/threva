import { REPORTS } from "@/lib/bench/reports";
import { reportText } from "@/lib/server/reports";

export const dynamic = "force-static";

export function generateStaticParams() {
  return REPORTS.map((r) => ({ id: r.id }));
}

/* The stored snapshot text of a preset report, byte for byte (its sha256 is listed on /reports). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const text = reportText(id);
  if (text === null) return new Response("Not found", { status: 404 });
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
