"use client";

import { explorerTx } from "@/config/brand";
import type { TxState } from "@/components/chain/useTx";

export function TxStatus({ s }: { s: TxState }) {
  if (s.phase === "idle") return null;
  if (s.phase === "wallet")
    return (
      <p className={`note ${s.slow ? "warn" : ""} m-0`} data-testid="tx-status">
        {s.slow
          ? "Still no transaction hash after 60 s: the wallet may not have broadcast it. Check its activity list; if nothing is pending, switch the wallet's Robinhood Chain RPC to https://rpc.mainnet.chain.robinhood.com and try again."
          : "Confirm in your wallet…"}
      </p>
    );
  if (s.phase === "mining")
    return (
      <p className="note m-0" data-testid="tx-status">
        Sent. Waiting for the receipt · <a className="linkx" href={explorerTx(s.hash)} target="_blank" rel="noreferrer">view on explorer</a>
      </p>
    );
  if (s.phase === "done")
    return (
      <p className={`note ${s.ok ? "good" : "bad"} m-0`} data-testid="tx-status">
        {s.ok ? "Confirmed on chain." : "The transaction reverted."} <a className="linkx" href={explorerTx(s.hash)} target="_blank" rel="noreferrer">View on explorer</a>
      </p>
    );
  return (
    <p className="note bad m-0" data-testid="tx-status">
      {s.message}
    </p>
  );
}
