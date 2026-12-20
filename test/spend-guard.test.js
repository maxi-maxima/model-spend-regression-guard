import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { computeSpendReport, renderMarkdown } from "../src/index.js";

test("fails when current model spend increases beyond the allowed threshold", () => {
  const priceTable = {
    "example-model": { input: 1, output: 5, cachedInput: 0.2 },
  };
  const baseline = [
    { route: "review", model: "example-model", inputTokens: 1000, outputTokens: 1000 },
  ];
  const current = [
    { route: "review", model: "example-model", inputTokens: 1000, outputTokens: 1500 },
  ];

  const report = computeSpendReport({
    baseline,
    current,
    priceTable,
    maxPercentIncrease: 20,
  });

  assert.equal(report.status, "fail");
  assert.equal(report.routes[0].route, "review");
  assert.equal(report.routes[0].percentChange > 20, true);

  const markdown = renderMarkdown(report);
  assert.match(markdown, /Status: fail/);
  assert.match(markdown, /review/);
});

function compare(record, options = {}) {
  return computeSpendReport({
    baseline: [{ model: "m", inputTokens: 100000 }],
    current: [record],
    priceTable: { m: { input: 1 } },
    ...options,
  });
}

test("an unpriced model or token category cannot silently cost zero", () => {
  assert.throws(() => compare({ model: "typo", inputTokens: 1 }), /current record 1.*typo/);
  assert.throws(() => compare({ model: "m", outputTokens: 1 }), /current record 1.*output/);
  assert.throws(() => compare({ model: "m", inputTokens: 1 }, {
    priceTable: { m: { input: -1 } },
  }), /baseline record 1.*input/);
});

test("default rates, explicit zero, cached input and token aliases remain usable", () => {
  const report = compare({ model: "other", prompt_tokens: "100000", cachedInputTokens: 50000, completion_tokens: 100 }, {
    priceTable: { default: { input: 2, cachedInput: 0, output: 0 } },
  });
  assert.equal(report.totalBaselineSpend, 0.2);
  assert.equal(report.totalCurrentSpend, 0.1);
  assert.equal(report.status, "pass");
  assert.equal(compare({ model: "m", inputTokens: 10, cachedInputTokens: 10 }).totalCurrentSpend, 0.00001);
});

test("invalid token counts and prices stop the report", () => {
  for (const inputTokens of [-1, 1.5, "bad", "", null, true, Infinity, 2 ** 53]) {
    assert.throws(() => compare({ model: "m", inputTokens }), /current record 1.*inputTokens/);
  }
  assert.throws(() => compare({ model: "m", inputTokens: 1, cachedInputTokens: 2 }), /cachedInputTokens/);
  assert.throws(() => compare({ model: "m", outputTokens: 1 }, {
    priceTable: { m: { input: 1, output: "unknown" } },
  }), /current record 1.*output/);
});

test("a small overage survives display rounding and equality still passes", () => {
  const over = compare({ model: "m", inputTokens: 125001 });
  assert.equal(over.status, "fail");
  assert.equal(over.routes[0].percentChange, 25.001);
  assert.equal(compare({ model: "m", inputTokens: 125000 }).status, "pass");
  assert.equal(compare({ model: "m", inputTokens: 110000 }, { maxPercentIncrease: 10 }).status, "pass");
  assert.equal(compare({ model: "m", inputTokens: 125006 }, { maxPercentIncrease: 25.007 }).status, "pass");
});

test("splitting the same usage over two records stays within a zero limit", () => {
  const usage = (inputTokens) => ({ model: "m", inputTokens });
  const report = computeSpendReport({
    baseline: [usage(300000)],
    current: [usage(100000), usage(200000)],
    priceTable: { m: { input: 1 } },
    maxPercentIncrease: 0,
  });
  assert.equal(report.status, "pass");
  assert.equal(report.routes[0].percentChange, 0);
});

test("round once after summing small charges across routes", () => {
  const report = computeSpendReport({
    current: ["a", "b", "c"].map((route) => ({ route, model: "m", inputTokens: 1 })),
    priceTable: { m: { input: 0.4 } },
  });
  assert.equal(report.totalCurrentSpend, 0.000001);
});

function runCli(...args) {
  return spawnSync(process.execPath, [
    "src/cli.js", "--baseline", "examples/baseline.jsonl", "--current", "examples/current.jsonl",
    "--prices", "examples/prices.json", "--format", "json", ...args,
  ], { cwd: new URL("../", import.meta.url), encoding: "utf8" });
}

test("CLI rejects invalid limits without printing a passing report", () => {
  for (const value of [[], [""], ["oops"], ["-1"], ["Infinity"]]) {
    const result = runCli("--max-percent", ...value);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /--max-percent/);
  }
});

test("CLI distinguishes a valid budget failure from invalid input", () => {
  for (const [limit, code] of [["0", 1], ["42.5", 0]]) {
    const result = runCli("--max-percent", limit);
    assert.equal(result.status, code);
    assert.equal(result.stderr, "");
    assert.equal(JSON.parse(result.stdout).status, code === 1 ? "fail" : "pass");
  }
});
