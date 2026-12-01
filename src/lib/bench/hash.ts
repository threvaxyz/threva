import { bytesToHex, keccak256, sha256, stringToBytes } from "viem";

/* Text fingerprints. keccak256 goes on chain (the contract stores bytes32); sha256 is what the report library publishes. */

export const keccakText = (text: string) => keccak256(stringToBytes(text));
export const sha256Text = (text: string) => sha256(stringToBytes(text)).slice(2);
export const ZERO32 = `0x${"0".repeat(64)}` as const;

/** keccak256 of the checker version string, stored with every re-check. */
export const versionHash = (version: string) => keccakText(version);

export { bytesToHex };
