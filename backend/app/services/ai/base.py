from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Protocol


class AIProviderError(Exception):
    """Normalized provider failure carrying a safe client-facing error code."""

    def __init__(self, code: str, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


@dataclass(frozen=True)
class RawAIResponse:
    content: str
    provider: str
    model: str
    prompt_tokens: int | None = None
    completion_tokens: int | None = None


class AIProvider(Protocol):
    name: str
    model_name: str

    def complete_json(
        self,
        *,
        task: str,
        system_prompt: str,
        user_prompt: str,
        context: dict[str, Any],
    ) -> RawAIResponse: ...
