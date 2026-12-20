#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { computeSpendReport, parseJsonLines, renderMarkdown } from "./index.js";

try {
  const args = parseArgs(process.argv.slice(2));
  if (!args.baseline || !args.current || !args.prices) {
    throw new Error("provide --baseline, --current, and --prices");
  }
  if (!["markdown", "json"].includes(args.format)) {
    throw new Error("--format must be markdown or json");
  }
  const report = computeSpendReport({
    baseline: parseJsonLines(readFileSync(args.baseline, "utf8")),
    current: parseJsonLines(readFileSync(args.current, "utf8")),
    priceTable: JSON.parse(readFileSync(args.prices, "utf8")),
    maxPercentIncrease: args.maxPercent,
  });

  if (args.format === "json") {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(renderMarkdown(report));
  }

  if (report.status === "fail") process.exitCode = 1;
} catch (error) {
  console.error(`model-spend-regression-guard: ${error.message}`);
  process.exitCode = 2;
}

function parseArgs(argv) {
  const parsed = {
    baseline: "",
    current: "",
    prices: "",
    maxPercent: 25,
    format: "markdown",
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--baseline") parsed.baseline = argv[++index] ?? "";
    else if (arg === "--current") parsed.current = argv[++index] ?? "";
    else if (arg === "--prices") parsed.prices = argv[++index] ?? "";
    else if (arg === "--max-percent") parsed.maxPercent = argv[++index] ?? "";
    else if (arg === "--format") parsed.format = argv[++index] ?? "";
    else if (arg === "--help" || arg === "-h") {
      printHelp();
      process.exit(0);
    } else throw new Error(`unknown argument: ${arg}`);
  }
  return parsed;
}

function printHelp() {
  console.log(`Model Spend Regression Guard

Usage:
  model-spend-regression-guard --baseline baseline.jsonl --current current.jsonl --prices prices.json

Options:
  --baseline <file>     Baseline JSONL usage records.
  --current <file>      Current JSONL usage records.
  --prices <file>       JSON price table per million tokens.
  --max-percent <num>   Non-negative percentage increase. Default: 25.
  --format <format>     markdown or json. Default: markdown.

Exit codes: 0 within budget, 1 over budget, 2 invalid input.
`);
}
