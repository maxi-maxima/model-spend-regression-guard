import assert from "node:assert/strict";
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
