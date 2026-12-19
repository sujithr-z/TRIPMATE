# TripMate Multi-Provider AI Failover

TripMate uses **Amazon Bedrock** as its primary LLM provider and **Hugging Face Inference Providers** (`Qwen/Qwen3-8B` via `https://router.huggingface.co/v1`) as its automatic fallback—requiring zero frontend changes.

## Architecture

- `backend/app/integrations/llm/base.py` — Common `LLMProvider` interface, `NormalizedLLMResponse`, `NormalizedToolCall`, `FailureKind`, and `ProviderError`.
- `backend/app/integrations/llm/bedrock_adapter.py` — Preserves `BedrockClient` (`app/integrations/bedrock.py`).
- `backend/app/integrations/llm/huggingface_adapter.py` — OpenAI-compatible HTTP client for Hugging Face Inference Providers.
- `backend/app/integrations/llm/manager.py` — `ProviderManager` with retries, `CircuitBreaker`, recovery probes, and CloudWatch Embedded Metric Format (EMF) logs (`TripMate/LLM` namespace).
- `backend/app/agents/orchestrator.py` — Single shared `TripMateOrchestrator` invoking `ProviderManager` and validating tool arguments with Pydantic.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `BEDROCK_ENABLED` | `true` | Set to `false` to skip Bedrock and route straight to Hugging Face. |
| `AWS_REGION` | `ap-south-2` | AWS region for Amazon Bedrock. |
| `BEDROCK_MODEL_ID` | `in.anthropic.claude-sonnet-5` | Bedrock inference profile or model ID. |
| `BEDROCK_TIMEOUT_SECONDS` | `15` | Timeout for Bedrock requests. |
| `HF_TOKEN` | *(secret)* | Hugging Face access token (store in **AWS Secrets Manager** for Lambda). |
| `HF_MODEL` | `Qwen/Qwen3-8B` | Hugging Face Inference Providers model ID. |
| `HF_TIMEOUT_SECONDS` | `20` | Timeout for Hugging Face requests. |

## Secrets Manager & Deployment

1. Store `HF_TOKEN` in AWS Secrets Manager (never hardcode it or commit `.env`).
2. Grant the Lambda execution role least-privilege permissions:
   - `bedrock:InvokeModel` / `bedrock:Converse` scoped to the configured `BEDROCK_MODEL_ID`.
   - `secretsmanager:GetSecretValue` scoped to the `HF_TOKEN` secret ARN.
3. Inject `HF_TOKEN` at deploy/runtime from Secrets Manager.
