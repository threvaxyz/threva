// Checks behind `npm run verify-deployment` (pure: the caller passes the RPC function, so the rules are unit tested).
//
// How it decides that an address runs this repository's ThrevaRunRegistry:
//   - The contract has no constructor arguments and no immutables, so its runtime code must equal this build's runtime byte
//     for byte, and its creation transaction's input must equal this build's creation code.
//   - chainBlock() must answer (ArbSys on Robinhood Chain) and runCount() must answer: the contract behaves, not only looks right.

export const NAME = "ThrevaRunRegistry";
export const CHAIN_ID = 4663;
const SEL_CHAIN_BLOCK = "0xd0e22f9d"; // chainBlock()
const SEL_RUN_COUNT = "0x9196b700"; // runCount()

const isAddr = (a) => typeof a === "string" && /^0x[0-9a-fA-F]{40}$/.test(a);
const isTx = (h) => typeof h === "string" && /^0x[0-9a-fA-F]{64}$/.test(h);
const isHex = (h) => typeof h === "string" && /^0x[0-9a-fA-F]*$/.test(h);
const same = (a, b) => String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();

export const expectedRuntime = (ART) => ART[NAME].runtime.toLowerCase();

/** input: { index, indexTx, rpc, ART }. Returns { ok, lines }. */
export async function verifyDeployment({ index, indexTx, rpc, ART }) {
  const lines = [];
  let failed = false;
  const ok = (m) => lines.push(`OK   ${m}`);
  const fail = (m) => {
    failed = true;
    lines.push(`FAIL ${m}`);
  };
  const done = () => ({ ok: !failed, lines });

  try {
    const id = await rpc("eth_chainId", []);
    if (Number(BigInt(id)) !== CHAIN_ID) {
      fail(`chain id ${id}, expected ${CHAIN_ID}`);
      return done();
    }
    ok(`chain id ${CHAIN_ID} (Robinhood Chain)`);
  } catch (e) {
    fail(`chain id unreadable: ${e.message}`);
    return done();
  }
  if (!isAddr(index)) {
    fail("give --registry <address>");
    return done();
  }
  try {
    const c = await rpc("eth_getCode", [index, "latest"]);
    if (!isHex(c) || c.length <= 2) throw new Error(`no code at ${index}`);
    if (String(c).toLowerCase() === expectedRuntime(ART)) ok(`${NAME} at ${index}: runtime matches this build byte for byte`);
    else fail(`${NAME} at ${index}: runtime differs from this build`);
  } catch (e) {
    fail(`${NAME}: ${e.message}`);
  }
  try {
    const [b, n] = await Promise.all([rpc("eth_call", [{ to: index, data: SEL_CHAIN_BLOCK }, "latest"]), rpc("eth_call", [{ to: index, data: SEL_RUN_COUNT }, "latest"])]);
    if (isHex(b) && b.length === 66 && BigInt(b) > 0n && isHex(n) && n.length === 66) ok(`chainBlock() = ${BigInt(b)}, runCount() = ${BigInt(n)}`);
    else fail("chainBlock() / runCount() did not answer as expected");
  } catch (e) {
    fail(`views unreadable: ${e.message}`);
  }
  if (!isTx(indexTx)) {
    fail(`${NAME}: no valid creation tx given; runtime alone is not a full match`);
    return done();
  }
  try {
    const [t, rc] = await Promise.all([rpc("eth_getTransactionByHash", [indexTx]), rpc("eth_getTransactionReceipt", [indexTx])]);
    const want = ART[NAME].creation.toLowerCase();
    if (!t || !rc) fail(`${NAME}: creation tx ${indexTx} not found`);
    else if (rc.status !== "0x1") fail(`${NAME}: creation tx failed`);
    else if (!same(rc.contractAddress, index)) fail(`${NAME}: tx created ${rc.contractAddress}, not ${index}`);
    else if (t.to) fail(`${NAME}: tx has a recipient, not a deployment`);
    else if (String(t.input).toLowerCase() === want) ok(`${NAME}: creation input is exactly this build's creation code (no constructor arguments)`);
    else fail(`${NAME}: creation input differs from this build`);
  } catch (e) {
    fail(`${NAME}: creation tx unreadable: ${e.message}`);
  }
  return done();
}
