from __future__ import annotations

from collections.abc import Callable
from uuid import UUID, uuid4

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Option, ProjectEvent
from app.tests.conftest import register_user


def test_project_crud_lifecycle_and_events(make_client: Callable[..., TestClient]) -> None:
    client = make_client()
    headers = register_user(client)

    prompt = "How should we launch a peer-to-peer textbook swap for first-year students?"
    created = client.post(
        "/api/v1/projects",
        json={"title": "Textbook Swap", "original_prompt": prompt},
        headers=headers,
    )
    assert created.status_code == 201
    project = created.json()
    project_id = project["id"]
    assert project["original_prompt"] == prompt
    assert project["status"] == "understand"
    assert project["context_confirmed"] is False

    # CSRF required on mutations.
    assert client.patch(f"/api/v1/projects/{project_id}", json={"title": "Nope"}).status_code == 403

    # Update title, objective, and archive.
    updated = client.patch(
        f"/api/v1/projects/{project_id}",
        json={
            "title": "Campus Textbook Exchange",
            "objective": "Validate demand with 20 students.",
            "status": "archived",
        },
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Campus Textbook Exchange"
    assert updated.json()["status"] == "archived"
    assert updated.json()["original_prompt"] == prompt

    # Default list hides archived; include_archived reveals it.
    assert client.get("/api/v1/projects").json() == []
    archived_list = client.get("/api/v1/projects?include_archived=true").json()
    assert len(archived_list) == 1

    # Search works.
    assert len(client.get("/api/v1/projects?include_archived=true&search=exchange").json()) == 1
    assert client.get("/api/v1/projects?include_archived=true&search=zzznope").json() == []

    # Restore.
    restored = client.patch(
        f"/api/v1/projects/{project_id}",
        json={"status": "understand"},
        headers=headers,
    )
    assert restored.status_code == 200
    assert restored.json()["status"] == "understand"

    # Verify events logged and cascade delete cleans dependent records.
    with Session(client.app.state.engine) as db:  # type: ignore[attr-defined]
        db.add(
            Option(
                project_id=UUID(project_id),
                title="Bulletin board pilot",
                description="Manual matching via form.",
                rationale="Lowest cost test.",
            )
        )
        db.commit()
        events = db.scalars(select(ProjectEvent)).all()
        assert {e.event_type for e in events} >= {
            "project.created",
            "project.archived",
            "project.restored",
        }

    deleted = client.delete(f"/api/v1/projects/{project_id}", headers=headers)
    assert deleted.status_code == 204
    assert client.get(f"/api/v1/projects/{project_id}").status_code == 404

    with Session(client.app.state.engine) as db:  # type: ignore[attr-defined]
        assert db.scalars(select(Option)).all() == []
        assert db.scalars(select(ProjectEvent)).all() == []


def test_user_cannot_access_another_users_project(make_client: Callable[..., TestClient]) -> None:
    client = make_client()
    headers_a = register_user(client, email="alice@example.com")
    created = client.post(
        "/api/v1/projects",
        json={"title": "Alice private", "original_prompt": "Confidential business decision draft."},
        headers=headers_a,
    )
    project_id = created.json()["id"]

    # Switch session to User B.
    headers_b = register_user(client, email="bob@example.com", display_name="Bob")

    assert client.get("/api/v1/projects").json() == []
    assert client.get(f"/api/v1/projects/{project_id}").status_code == 404
    assert (
        client.patch(
            f"/api/v1/projects/{project_id}",
            json={"title": "Hacked"},
            headers=headers_b,
        ).status_code
        == 404
    )
    assert client.delete(f"/api/v1/projects/{project_id}", headers=headers_b).status_code == 404

    # Unknown UUID also returns safe 404.
    assert client.get(f"/api/v1/projects/{uuid4()}").status_code == 404
