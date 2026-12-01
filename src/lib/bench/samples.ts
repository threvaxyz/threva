import a from "@/data/samples/sample-eth-supply.json";
import b from "@/data/samples/sample-uniswap-governance.json";

/*
 * Sample runs: answers WRITTEN BY THE THREVA TEAM to show the checker at work, placed in the slots of two allowlisted models.
 * They are not output of those models and carry no actual cost. Their source checks are computed live by the checker when the
 * page loads, and their estimates use the live model prices.
 */
export type SampleRun = {
  id: string;
  kind: "sample";
  title: string;
  reportId: string;
  instruction: string;
  modelA: string;
  modelB: string;
  note: string;
  answerA: string;
  answerB: string;
};

export const SAMPLES: SampleRun[] = [a as SampleRun, b as SampleRun];
export const sampleById = (id: string) => SAMPLES.find((s) => s.id === id) ?? null;
