export function computeSpendReport(input) {
  const { maxPercentIncrease: limit = 25, priceTable = {} } = input;
  const maxPercentIncrease = nonNegativeNumber(limit, "--max-percent");
  const baselineByRoute = summarizeByRoute(input.baseline ?? [], priceTable, "baseline");
  const currentByRoute = summarizeByRoute(input.current ?? [], priceTable, "current");
  const routes = [...new Set([...baselineByRoute.keys(), ...currentByRoute.keys()])]
    .sort()
    .map((route) => {
      const baselineSpend = baselineByRoute.get(route) ?? 0;
      const currentSpend = currentByRoute.get(route) ?? 0;
      const absoluteChange = currentSpend - baselineSpend;
      return {
        route,
        baselineSpend: roundMoney(baselineSpend),
        currentSpend: roundMoney(currentSpend),
        absoluteChange: roundMoney(absoluteChange),
        percentChange: reportPercent(baselineSpend, currentSpend, maxPercentIncrease),
      };
    });

  const status = routes.some((route) => route.percentChange > maxPercentIncrease) ? "fail" : "pass";

  return {
    status,
    maxPercentIncrease,
    totalBaselineSpend: totalSpend(baselineByRoute),
    totalCurrentSpend: totalSpend(currentByRoute),
    routes,
  };
}

function reportPercent(baseline, current, limit) {
  if (baseline === 0) return current > 0 ? 100 : 0;
  const raw = ((current - baseline) / baseline) * 100;
  if (!Number.isFinite(raw)) throw new Error("spend change out of range");
  // Suppress floating-point noise, including at a zero limit.
  const change = Number(raw.toFixed(10));
  const rounded = Number(change.toFixed(2));
  // Keep extra digits when two decimals would change the budget decision.
  return (change > limit) === (rounded > limit) ? rounded : change;
}

function summarizeByRoute(records, priceTable, source) {
  const summary = new Map();
  for (const [index, record] of records.entries()) {
    const context = `${source} record ${index + 1}`;
    const spend = calculateRecordSpend(record, priceTable, context);
    const route = record.route ?? "default";
    summary.set(route, (summary.get(route) ?? 0) + spend);
  }
  return summary;
}

function nonNegativeNumber(value, field) {
  const number = typeof value === "string" && value.trim() ? Number(value) : value;
  if (!Number.isFinite(number) || number < 0) {
    throw new Error(`${field} must be a finite non-negative number`);
  }
  return number;
}

function tokenCount(value, field) {
  if (value === undefined) return 0;
  const count = nonNegativeNumber(value, field);
  if (!Number.isSafeInteger(count)) throw new Error(`${field} must be a safe integer`);
  return count;
}

function calculateRecordSpend(record, priceTable, context) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    throw new Error(`${context}: expected a usage object`);
  }
  const { inputTokens = record.prompt_tokens, outputTokens = record.completion_tokens } = record;
  if (inputTokens === undefined && outputTokens === undefined) {
    throw new Error(`${context}: missing inputTokens or outputTokens`);
  }
  const input = tokenCount(inputTokens, `${context} inputTokens`);
  const output = tokenCount(outputTokens, `${context} outputTokens`);
  const cached = tokenCount(record.cachedInputTokens, `${context} cachedInputTokens`);
  if (cached > input) throw new Error(`${context}: cachedInputTokens exceeds inputTokens`);

  const prices = Object.hasOwn(priceTable, record.model) ? priceTable[record.model] : priceTable.default;
  if (!prices) throw new Error(`${context}: no prices for model ${record.model ?? "(missing)"}`);
  function charge(tokens, price, field) {
    if (tokens === 0) return 0;
    return (tokens / 1_000_000) * nonNegativeNumber(price, `${context} ${field} price`);
  }

  return (
    charge(input - cached, prices.input, "input") +
    charge(cached, prices.cachedInput === undefined ? prices.input : prices.cachedInput, "cachedInput") +
    charge(output, prices.output, "output")
  );
}

function totalSpend(summary) {
  let total = 0;
  for (const amount of summary.values()) total += amount;
  return roundMoney(total);
}

function roundMoney(value) {
  if (!Number.isFinite(value)) throw new Error("spend out of range");
  return Number(value.toFixed(6));
}

export function parseJsonLines(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

export function renderMarkdown(report) {
  const lines = [
    "# Model Spend Regression Report",
    "",
    `Status: ${report.status}`,
    `Allowed increase: ${report.maxPercentIncrease}%`,
    `Baseline spend: $${report.totalBaselineSpend}`,
    `Current spend: $${report.totalCurrentSpend}`,
    "",
    "## Routes",
    "",
  ];

  for (const route of report.routes) {
    lines.push(
      `- ${route.route}: $${route.baselineSpend} -> $${route.currentSpend} (${route.percentChange}%)`,
    );
  }

  return `${lines.join("\n")}\n`;
}
