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

加上 `--format json` 可输出 JSON 报告。默认允许增长 25%，设为 `--max-percent 0` 则不允许任何增长。

| 退出码 | 含义 |
| --- | --- |
| `0` | 所有路由都在预算内。 |
| `1` | 至少一条路由超出阈值，报告会列出变化。 |
| `2` | 参数或输入有误，诊断信息写入标准错误，不输出报告。 |

仓库示例的花费增长了 41.67%，按默认阈值会超预算，设为 `--max-percent 50` 就能通过。如果保留两位小数会改变判断，报告会显示更多小数位。

## 用量记录格式

```json
{"route":"review","model":"example-model","inputTokens":1000,"outputTokens":1500}
```

支持的 token 字段别名：

- `inputTokens` 或 `prompt_tokens`
- `outputTokens` 或 `completion_tokens`
- `cachedInputTokens`

每条记录至少提供输入或输出中的一项。数量必须是非负安全整数，输入总数应包含缓存命中的部分。例如输入 1,000 个 token，其中 200 个命中缓存，就按 800 个普通输入和 200 个缓存输入计费。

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

先查模型对应的价格。表中没有该模型时，使用 `default` 条目。实际计费的每一项都需要有限的非负单价。省略 `cachedInput` 会沿用普通输入单价，免费缓存请明确写 `0`。缺少价格或数量无效时，报错会注明基准文件或当前文件及记录序号，从 1 开始，跳过空行。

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
