"""Amazon Bedrock Converse API wrapper with tool calling."""

import os
from typing import Any

import boto3


class BedrockClient:
    """Thin wrapper around boto3 bedrock-runtime converse API."""

    def __init__(
        self,
        model_id: str | None = None,
        region_name: str | None = None,
    ) -> None:
        self.model_id = model_id or os.getenv(
            "BEDROCK_MODEL_ID", "anthropic.claude-3-5-sonnet-20241022-v2:0"
        )
        self.region_name = region_name or os.getenv("AWS_REGION", "eu-north-1")
        self._client = boto3.client("bedrock-runtime", region_name=self.region_name)

    def converse(
        self,
        messages: list[dict[str, Any]],
        system_prompt: str,
        tool_config: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        kwargs: dict[str, Any] = {
            "modelId": self.model_id,
            "system": [{"text": system_prompt}],
            "messages": messages,
            "inferenceConfig": {"maxTokens": 2048, "temperature": 0.4},
        }
        if tool_config:
            kwargs["toolConfig"] = tool_config
        return self._client.converse(**kwargs)
