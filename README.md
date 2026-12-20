# Model Spend Regression Guard

Fail CI when LLM token usage or model spend regresses beyond your budget.

## Why Now

Agentic coding workflows are getting more capable, but they can quietly become more expensive after a prompt change, model swap, or wider context window. Current trend signals around AI workspaces, agent harnesses, planning tools, and cost-aware routing all point to the same pain: teams need a cheap guardrail that says "this route now costs 38% more than last week."

This CLI compares baseline and current JSONL usage records using a price table per million tokens.

## Install

```bash
npm install -g model-spend-regression-guard
```

Or run from a clone:

```bash
npm test
node src/cli.js --baseline examples/baseline.jsonl --current examples/current.jsonl --prices examples/prices.json
```

## Quick Start

```bash
model-spend-regression-guard \
  --baseline baseline.jsonl \
  --current current.jsonl \
  --prices prices.json \
  --max-percent 20
```

Use `--format json` for a machine-readable report. The default limit is 25%. A limit of `0` allows no increase.

| Exit code | Meaning |
| --- | --- |
| `0` | Every route stays within the limit. |
| `1` | At least one route exceeds the limit. The report identifies the change. |
| `2` | Invalid arguments or input. The diagnostic goes to stderr and no report is printed. |

The bundled example increases spend by 41.67%, so it fails with the default limit and passes with `--max-percent 50`. The report keeps extra decimal places when rounding to two would change the comparison.

## Usage Record Format

```json
{"route":"review","model":"example-model","inputTokens":1000,"outputTokens":1500}
```

Supported token aliases:

- `inputTokens` or `prompt_tokens`
- `outputTokens` or `completion_tokens`
- `cachedInputTokens`

Supply at least one input or output count per record. Counts must be non-negative safe integers. Include cached tokens in the input total. For example, 1,000 input tokens with 200 cached tokens are billed as 800 regular and 200 cached.

## Price Table Format

Prices are per million tokens:

```json
{
  "example-model": {
    "input": 1,
    "output": 5,
    "cachedInput": 0.2
  }
}
```

The guard uses the model's entry or a `default` entry if the model is absent from the table. Each billed category needs a finite, non-negative rate. Omit `cachedInput` to use the regular input rate, or set it to `0` for free cache hits. Missing prices and invalid counts identify the baseline or current record, counting nonblank lines from 1.

## Roadmap

- OpenAI/Anthropic export adapters
- GitHub Actions summary output
- Per-route absolute dollar caps

## Development

```bash
npm test
npm run check
```

## License

MIT
