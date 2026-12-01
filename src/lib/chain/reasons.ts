/* Reason bits of ThrevaRunRegistry (contracts/src/ThrevaRunRegistry.sol), in the same order. Parity is tested. */

export const REASONS = [
  { name: "R_ZERO_HASH", text: "A required hash is empty" },
  { name: "R_MODEL_ID", text: "A model id is empty, too long or has spaces or special characters" },
  { name: "R_SAME_MODEL", text: "Both sides name the same model" },
  { name: "R_BAD_TALLY", text: "A tally says more was found than was checked" },
  { name: "R_BAD_FLAGS", text: "Flags do not fit the costs (a sample run has no actual cost)" },
  { name: "R_COST_CAP", text: "A cost is above $1,000" },
  { name: "R_ALREADY_ANCHORED", text: "This exact run is already on record" },
  { name: "R_NO_RUN", text: "That run id does not exist" },
  { name: "R_BAD_SIDE", text: "Pick side must be model A or model B" },
  { name: "R_TASK_LABEL", text: "The task label must be 1 to 64 bytes" },
  { name: "R_PICK_EXISTS", text: "You already have a current pick for this task: supersede it instead" },
  { name: "R_NO_PICK", text: "That pick id does not exist" },
  { name: "R_NOT_YOURS", text: "Only the researcher who made the pick can supersede it" },
  { name: "R_SUPERSEDED", text: "That pick was already superseded" },
  { name: "R_REASON", text: "The reason must be 3 to 280 bytes" },
  { name: "R_SAME_CHOICE", text: "The new pick names the same run and side" },
  { name: "R_SELF_RECHECK", text: "A run's author cannot re-check their own run" },
  { name: "R_ALREADY_RECHECKED", text: "This wallet already re-checked this run" },
  { name: "R_RECHECK_FULL", text: "This run already has 32 re-checks" },
] as const;

export const bit = (name: (typeof REASONS)[number]["name"]) => 1n << BigInt(REASONS.findIndex((r) => r.name === name));

export function reasonsOf(bits: bigint): { name: string; text: string }[] {
  return REASONS.filter((_, i) => (bits >> BigInt(i)) & 1n);
}

export const FLAG_ACTUAL_COST = 1;
export const FLAG_SAMPLE = 2;
export const VERDICT = ["Nothing to check", "Model A kept closer to the report", "Model B kept closer to the report", "Tie"] as const;
