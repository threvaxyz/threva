import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { reportMeta } from "@/lib/bench/reports";

/** The stored snapshot text of a preset report (exact bytes, UTF-8), or null for an unknown id. */
export function reportText(id: string): string | null {
  if (!reportMeta(id) || !/^[a-z0-9-]{3,48}$/.test(id)) return null;
  return readFileSync(join(process.cwd(), "src", "data", "reports", `${id}.txt`), "utf8");
}
