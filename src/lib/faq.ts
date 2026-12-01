import { BRAND } from "@/config/brand";

export const FAQ = [
  {
    q: `What does ${BRAND.name} do?`,
    a: `It sends one public Web3 report and one instruction to two AI models, shows both answers side by side with what each cost, and checks every quote and number in each answer against the report text. You then keep your pick of model for that kind of task.`,
  },
  {
    q: "Are the answers on this site written by the models?",
    a: "Only when live model calls are on (the banner at the top says which). Without the owner's key the site shows sample runs: answers written by the THREVA team to show the checker at work, badged as samples, with no actual cost. Their source checks are still computed live in your browser.",
  },
  {
    q: "How is the cost estimate made, and how close is it?",
    a: "Input tokens are counted with the o200k tokenizer and multiplied by the model's prompt price; the maximum output length is priced at the completion price. Each model has its own tokenizer, so the input part is an estimate; the output part is the most the model can bill, so a real run usually costs less. The actual cost after a run is the figure the provider returns.",
  },
  {
    q: "Does the source check prove an answer is right?",
    a: "No. It proves that a quoted passage or a number appears in the report (or does not). An answer can quote correctly and still draw a wrong conclusion, and a number not found may be arithmetic the model did. The check tells you where to look; the reading is yours.",
  },
  {
    q: "Who pays for live runs, and what stops abuse?",
    a: "Live runs spend the site owner's OpenRouter credit. So the bench only offers low-priced models on an allowlist, caps input and output tokens, allows a few runs per network per day, and stops for everyone when the daily budget is used up. The limits are listed on the method page and read live from the server.",
  },
  {
    q: "What goes on chain, and do I need the token?",
    a: `Only hashes, model ids, costs in micro-dollars and the source-check counts go on ${BRAND.chainName}; report and answer texts stay off chain. Anchoring a run or recording a pick costs gas in ETH from your own wallet. No token is needed for anything on this site.`,
  },
] as const;
