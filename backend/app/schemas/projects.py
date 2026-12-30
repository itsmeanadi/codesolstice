from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import ProjectStatus


class ProjectCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=200)
    original_prompt: str = Field(min_length=10, max_length=6000)

    @field_validator("title", "original_prompt")
    @classmethod
    def strip_required(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("This field cannot be blank.")
        return cleaned


class ProjectUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=200)
    objective: str | None = Field(default=None, max_length=2000)
    status: ProjectStatus | None = None

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Title cannot be blank.")
        return cleaned


class ProjectCounts(BaseModel):
    options: int = 0
    decisions: int = 0
    execution_items: int = 0
    workflow_runs: int = 0


class ProjectSummaryResponse(BaseModel):
    id: UUID
    title: str
    original_prompt: str
    objective: str | None
    status: ProjectStatus
    context_confirmed: bool
    stale_stages: list[str]
    created_at: datetime
    updated_at: datetime


class ProjectDetailResponse(ProjectSummaryResponse):
    context_json: dict[str, Any]
    challenge_state_json: dict[str, Any]
    counts: ProjectCounts
