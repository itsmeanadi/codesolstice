from __future__ import annotations

from typing import Any

import openai
from openai import OpenAI

from app.core.config import Settings
from app.services.ai.base import AIProviderError, RawAIResponse


class OpenAIProvider:
    """Server-side OpenAI JSON provider with timeout and output token bounds."""

    name = "openai"

    def __init__(self, settings: Settings) -> None:
        self.model_name = settings.openai_model
        self._max_tokens = settings.openai_max_output_tokens
        self._client = OpenAI(
            api_key=settings.openai_api_key,
            timeout=settings.openai_timeout_seconds,
            max_retries=1,
        )

    def complete_json(
        self,
        *,
        task: str,  # noqa: ARG002
        system_prompt: str,
        user_prompt: str,
        context: dict[str, Any],  # noqa: ARG002
    ) -> RawAIResponse:
        try:
            completion = self._client.chat.completions.create(
                model=self.model_name,
                temperature=0.4,
                max_tokens=self._max_tokens,
                response_format={"type": "json_object"},
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
            )
        except openai.APITimeoutError as exc:
            raise AIProviderError(
                code="AI_TIMEOUT",
                message="The AI provider timed out. Your input is saved — please retry.",
                status_code=504,
            ) from exc
        except openai.RateLimitError as exc:
            raise AIProviderError(
                code="AI_RATE_LIMITED",
                message="AI provider rate limit or quota reached. Please wait and retry.",
                status_code=429,
            ) from exc
        except openai.AuthenticationError as exc:
            raise AIProviderError(
                code="AI_CONFIG_ERROR",
                message="The server AI configuration is invalid. Contact the administrator.",
                status_code=503,
            ) from exc
        except openai.APIError as exc:
            raise AIProviderError(
                code="AI_PROVIDER_ERROR",
                message="The AI service returned an error. Your input is saved — please retry.",
                status_code=502,
            ) from exc

        content = completion.choices[0].message.content or ""
        usage = completion.usage
        return RawAIResponse(
            content=content,
            provider=self.name,
            model=self.model_name,
            prompt_tokens=usage.prompt_tokens if usage else None,
            completion_tokens=usage.completion_tokens if usage else None,
        )
