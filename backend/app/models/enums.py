from __future__ import annotations

from enum import StrEnum


class ProjectStatus(StrEnum):
    UNDERSTAND = "understand"
    EXPLORE = "explore"
    CHALLENGE = "challenge"
    DECIDE = "decide"
    EXECUTE = "execute"
    COMPLETED = "completed"
    ARCHIVED = "archived"


class WorkflowStage(StrEnum):
    UNDERSTAND = "understand"
    EXPLORE = "explore"
    CHALLENGE = "challenge"
    DECIDE = "decide"
    EXECUTE = "execute"


class RunStatus(StrEnum):
    PENDING = "pending"
    SUCCEEDED = "succeeded"
    FAILED = "failed"


class ExecutionItemType(StrEnum):
    MILESTONE = "milestone"
    TASK = "task"
    OPEN_QUESTION = "open_question"


class ExecutionItemStatus(StrEnum):
    TODO = "todo"
    IN_PROGRESS = "in_progress"
    DONE = "done"
    BLOCKED = "blocked"
