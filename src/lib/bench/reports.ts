import index from "@/data/reports/index.json";

/*
 * The preset report library: public Web3 documents fetched at a pinned commit and stored as text snapshots
 * (src/data/reports/<id>.txt, refreshed with `npm run reports:fetch`). Metadata only here, so it can ship to the browser;
 * the texts are served as static files at /reports/<id>/text and read from disk on the server.
 */

export type ReportMeta = {
  id: string;
  title: string;
  publisher: string;
  kind: string;
  repo: string;
  path: string;
  page: string;
  license: string;
  instruction: string;
  commit: string;
  raw: string;
  fetchedAt: string;
  bytes: number;
  sha256: string;
};

export const REPORTS: ReportMeta[] = index as ReportMeta[];
export const DEFAULT_REPORT = REPORTS[0].id;
export const reportMeta = (id: string) => REPORTS.find((r) => r.id === id) ?? null;
export const reportTextUrl = (id: string) => `/reports/${id}/text`;
