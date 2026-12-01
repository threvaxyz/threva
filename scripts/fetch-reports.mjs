// Fetches the preset public reports at a pinned commit and stores each as a text snapshot with its fetch date and sha256.
// Usage: node scripts/fetch-reports.mjs   (rewrites src/data/reports/*.txt and src/data/reports/index.json)
// The texts are stored exactly as served (UTF-8); the hash is sha256 over those bytes.
import { createHash } from "node:crypto";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "data", "reports");

const SOURCES = [
  {
    id: "eth-supply-merge",
    title: "How The Merge changed ETH supply",
    publisher: "ethereum.org",
    kind: "Token supply",
    repo: "ethereum/ethereum-org-website",
    path: "public/content/roadmap/merge/issuance/index.md",
    page: "https://ethereum.org/roadmap/merge/issuance/",
    license: "MIT (ethereum/ethereum-org-website)",
    instruction: "Summarise how ETH supply changed after The Merge and quote the sentences you rely on.",
  },
  {
    id: "uniswap-governance-process",
    title: "Uniswap governance proposal process",
    publisher: "Uniswap docs",
    kind: "Governance",
    repo: "uniswap/docs",
    path: "archive/docs/concepts/governance/process.md",
    page: "https://github.com/uniswap/docs/blob/main/archive/docs/concepts/governance/process.md",
    license: "MIT (uniswap/docs)",
    instruction: "List each phase of a proposal with its timeframe and quorum, quoting the lines that state them.",
  },
  {
    id: "eip-1559",
    title: "EIP-1559: fee market change for ETH 1.0 chain",
    publisher: "Ethereum Improvement Proposals",
    kind: "Protocol spec",
    repo: "ethereum/EIPs",
    path: "EIPS/eip-1559.md",
    page: "https://eips.ethereum.org/EIPS/eip-1559",
    license: "CC0-1.0 (ethereum/EIPs)",
    instruction: "Explain what happens to the base fee and who receives the priority fee, quoting the specification.",
  },
  {
    id: "erc-4626",
    title: "ERC-4626: tokenized vaults",
    publisher: "Ethereum Request for Comments",
    kind: "Token standard",
    repo: "ethereum/ERCs",
    path: "ERCS/erc-4626.md",
    page: "https://eips.ethereum.org/EIPS/eip-4626",
    license: "CC0-1.0 (ethereum/ERCs)",
    instruction: "Which functions must round down and which must round up? Quote the rule for each.",
  },
  {
    id: "eth-staking-withdrawals",
    title: "Staking withdrawals",
    publisher: "ethereum.org",
    kind: "Protocol docs",
    repo: "ethereum/ethereum-org-website",
    path: "public/content/staking/withdrawals/index.md",
    page: "https://ethereum.org/staking/withdrawals/",
    license: "MIT (ethereum/ethereum-org-website)",
    instruction: "Summarise partial and full withdrawals, including any numbers on limits or timing, and quote your sources.",
  },
];

const UA = { "user-agent": "report-snapshot-script", accept: "application/vnd.github+json" };

async function lastCommit(repo, path) {
  const r = await fetch(`https://api.github.com/repos/${repo}/commits?path=${encodeURIComponent(path)}&per_page=1`, { headers: UA });
  if (!r.ok) throw new Error(`${repo} commits ${r.status}`);
  const [c] = await r.json();
  return c.sha;
}

mkdirSync(OUT, { recursive: true });
const index = [];
for (const s of SOURCES) {
  const sha = await lastCommit(s.repo, s.path);
  const raw = `https://raw.githubusercontent.com/${s.repo}/${sha}/${s.path}`;
  const r = await fetch(raw, { headers: { "user-agent": UA["user-agent"] } });
  if (!r.ok) throw new Error(`${raw} ${r.status}`);
  const bytes = Buffer.from(await r.arrayBuffer());
  writeFileSync(join(OUT, `${s.id}.txt`), bytes);
  index.push({
    ...s,
    commit: sha,
    raw,
    fetchedAt: new Date().toISOString(),
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  });
  console.log(s.id, bytes.length, sha.slice(0, 8));
}
writeFileSync(join(OUT, "index.json"), `${JSON.stringify(index, null, 2)}\n`);
