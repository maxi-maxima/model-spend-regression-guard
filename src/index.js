export function computeSpendReport(input) {
  const baselineByRoute = summarizeByRoute(input.baseline ?? [], input.priceTable ?? {});
  const currentByRoute = summarizeByRoute(input.current ?? [], input.priceTable ?? {});
  const routes = [...new Set([...baselineByRoute.keys(), ...currentByRoute.keys()])]
    .sort()
    .map((route) => {
      const baselineSpend = baselineByRoute.get(route)?.spend ?? 0;
      const currentSpend = currentByRoute.get(route)?.spend ?? 0;
      const absoluteChange = currentSpend - baselineSpend;
      const percentChange = baselineSpend === 0 ? (currentSpend > 0 ? 100 : 0) : (absoluteChange / baselineSpend) * 100;
      return {
        route,
        baselineSpend: roundMoney(baselineSpend),
        currentSpend: roundMoney(currentSpend),
        absoluteChange: roundMoney(absoluteChange),
        percentChange: Number(percentChange.toFixed(2)),
      };
    });

  const maxPercentIncrease = input.maxPercentIncrease ?? 25;
  const status = routes.some((route) => route.percentChange > maxPercentIncrease) ? "fail" : "pass";

  return {
    status,
    maxPercentIncrease,
    totalBaselineSpend: roundMoney(sum(routes.map((route) => route.baselineSpend))),
    totalCurrentSpend: roundMoney(sum(routes.map((route) => route.currentSpend))),
    routes,
  };
}

function summarizeByRoute(records, priceTable) {
  const summary = new Map();
  for (const record of records) {
    const route = record.route ?? "default";
    const spend = calculateRecordSpend(record, priceTable);
    const current = summary.get(route) ?? { spend: 0 };
    current.spend += spend;
    summary.set(route, current);
  }
  return summary;
}

function calculateRecordSpend(record, priceTable) {
  const prices = priceTable[record.model] ?? priceTable.default ?? {};
  const inputPrice = Number(prices.input ?? 0);
  const outputPrice = Number(prices.output ?? 0);
  const cachedInputPrice = Number(prices.cachedInput ?? inputPrice);
  const inputTokens = Number(record.inputTokens ?? record.prompt_tokens ?? 0);
  const outputTokens = Number(record.outputTokens ?? record.completion_tokens ?? 0);
  const cachedInputTokens = Number(record.cachedInputTokens ?? 0);
  const uncachedInputTokens = Math.max(0, inputTokens - cachedInputTokens);

  return (
    (uncachedInputTokens / 1_000_000) * inputPrice +
    (cachedInputTokens / 1_000_000) * cachedInputPrice +
    (outputTokens / 1_000_000) * outputPrice
  );
}

function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

function roundMoney(value) {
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
