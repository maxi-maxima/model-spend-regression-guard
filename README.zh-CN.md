# Model Spend Regression Guard

当 LLM token 用量或模型花费超过预算阈值时，让 CI 失败。

## 为什么现在需要

Agentic 编程流程越来越强，但一次 prompt 修改、模型切换或上下文窗口扩大，都可能悄悄提高成本。当前 AI workspace、agent harness、规划工具、成本感知路由等趋势都指向同一个痛点：团队需要一个便宜的门禁，告诉你“这条 route 现在比上周贵了 38%”。

这个 CLI 使用按百万 token 计价的价格表，对比 baseline 和 current 两份 JSONL 用量记录。

## 安装

```bash
npm install -g model-spend-regression-guard
```

或在克隆后的目录中运行：

```bash
npm test
node src/cli.js --baseline examples/baseline.jsonl --current examples/current.jsonl --prices examples/prices.json
```

## 快速开始

```bash
model-spend-regression-guard \
  --baseline baseline.jsonl \
  --current current.jsonl \
  --prices prices.json \
  --max-percent 20
```

当任意 route 的花费增长超过阈值时，命令退出码为 `1`。

## 用量记录格式

```json
{"route":"review","model":"example-model","inputTokens":1000,"outputTokens":1500}
```

支持的 token 字段别名：

- `inputTokens` 或 `prompt_tokens`
- `outputTokens` 或 `completion_tokens`
- `cachedInputTokens`

## 价格表格式

价格按百万 token 计：

```json
{
  "example-model": {
    "input": 1,
    "output": 5,
    "cachedInput": 0.2
  }
}
```

## 路线图

- OpenAI/Anthropic 导出适配器
- GitHub Actions summary 输出
- 按 route 设置绝对金额上限

## 开发

```bash
npm test
npm run check
```

## 许可证

MIT
