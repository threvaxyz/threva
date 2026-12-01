"use client";

import { useCallback, useState } from "react";
import { useWallet } from "@/components/wallet/WalletProvider";
import { explain, waitForReceipt } from "@/lib/client";

export type TxState =
  | { phase: "idle" }
  | { phase: "wallet"; slow: boolean }
  | { phase: "mining"; hash: string }
  | { phase: "done"; hash: string; ok: boolean; logs: { address: string; topics: string[]; data: string }[] }
  | { phase: "error"; message: string };

/*
 * Sends one transaction through the connected wallet (gas, EIP-1559 fees and a balance check come from prepareTx inside the
 * wallet provider) and waits for the receipt. If the wallet has not returned a hash after 60 s, the visitor is told the wallet
 * may not have broadcast it (seen with some wallets' default RPC on Robinhood Chain).
 */
export function useTx() {
  const wallet = useWallet();
  const [state, setState] = useState<TxState>({ phase: "idle" });
  const send = useCallback(
    async (to: string, data: string) => {
      setState({ phase: "wallet", slow: false });
      const timer = setTimeout(() => setState((s) => (s.phase === "wallet" ? { phase: "wallet", slow: true } : s)), 60_000);
      try {
        const hash = await wallet.sendTransaction({ to, data });
        clearTimeout(timer);
        setState({ phase: "mining", hash });
        const r = await waitForReceipt(hash, 180_000);
        setState({ phase: "done", hash, ok: r.ok, logs: r.logs });
        return r.ok ? { hash, logs: r.logs } : null;
      } catch (e) {
        clearTimeout(timer);
        setState({ phase: "error", message: explain(e) });
        return null;
      }
    },
    [wallet],
  );
  return { state, send, reset: () => setState({ phase: "idle" }) };
}
