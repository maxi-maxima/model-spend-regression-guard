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

The command exits with code `1` when any route exceeds the allowed percentage increase.

## Usage Record Format

```json
{"route":"review","model":"example-model","inputTokens":1000,"outputTokens":1500}
```

Supported token aliases:

- `inputTokens` or `prompt_tokens`
- `outputTokens` or `completion_tokens`
- `cachedInputTokens`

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
