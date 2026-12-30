from __future__ import annotations

from collections.abc import Callable

from fastapi.testclient import TestClient

from app.tests.conftest import csrf_headers


def _demo_login(client: TestClient) -> dict[str, str]:
    resp = client.post("/api/v1/auth/demo")
    assert resp.status_code == 200
    return csrf_headers(client)


def test_seeded_demo_project_is_consistent_and_not_stale(
    make_client: Callable[..., TestClient],
) -> None:
    client = make_client(demo_mode=True)
    headers = _demo_login(client)
    projects = client.get("/api/v1/projects", headers=headers).json()
    sample = next(p for p in projects if "Campus Textbook Exchange" in p["title"])
    detail = client.get(f"/api/v1/projects/{sample['id']}", headers=headers).json()

    assert detail["status"] == "execute"
    assert detail["context_confirmed"] is True
    assert detail["stale_stages"] == []
    assert detail["counts"]["options"] >= 3
    assert detail["counts"]["decisions"] == 1
    assert detail["counts"]["execution_items"] >= 5

    # Re-confirming unchanged context must NOT mark downstream stages stale.
    ctx = detail["context_json"]
    unchanged = client.put(
        f"/api/v1/projects/{sample['id']}/context",
        json={
            "objective": ctx["objective"],
            "current_knowledge": ctx["current_knowledge"],
            "constraints": ctx["constraints"],
            "prior_attempts": ctx["prior_attempts"],
            "success_criteria": ctx["success_criteria"],
            "unknowns": ctx["unknowns"],
            "summary_for_user_confirmation": ctx["summary_for_user_confirmation"],
            "confirm": True,
        },
        headers=headers,
    )
    assert unchanged.status_code == 200
    assert unchanged.json()["stale_stages"] == []

    # Archiving and restoring must preserve the real stage ('execute'), not reset to 'understand'.
    archived = client.patch(
        f"/api/v1/projects/{sample['id']}",
        json={"status": "archived"},
        headers=headers,
    )
    assert archived.status_code == 200
    assert archived.json()["status"] == "archived"

    restored = client.patch(
        f"/api/v1/projects/{sample['id']}",
        json={"status": "understand"},
        headers=headers,
    )
    assert restored.status_code == 200
    assert restored.json()["status"] == "execute"
    assert restored.json()["stale_stages"] == []


def test_new_project_stale_flags_only_populated_stages_on_real_edit(
    make_client: Callable[..., TestClient],
) -> None:
    client = make_client(demo_mode=True)
    headers = _demo_login(client)
    created = client.post(
        "/api/v1/projects",
        json={
            "title": "Study Buddy Matcher",
            "original_prompt": "Help students find exam prep partners before finals week.",
        },
        headers=headers,
    )
    assert created.status_code == 201
    pid = created.json()["id"]

    # Confirm initial context
    client.put(
        f"/api/v1/projects/{pid}/context",
        json={
            "objective": "Match 20 study pairs before finals.",
            "current_knowledge": [],
            "constraints": ["1 week left"],
            "prior_attempts": [],
            "success_criteria": [],
            "unknowns": [],
            "summary_for_user_confirmation": "Initial context.",
            "confirm": True,
        },
        headers=headers,
    )

    # Generate only Explore options (Challenge/Decide/Execute stay empty)
    exp = client.post(f"/api/v1/projects/{pid}/explore", json={}, headers=headers)
    assert exp.status_code == 200

    # Edit context materially -> only 'explore' should be marked stale, not empty stages.
    edited = client.put(
        f"/api/v1/projects/{pid}/context",
        json={
            "objective": "Match 40 study pairs across 2 departments.",
            "current_knowledge": [],
            "constraints": ["5 days left"],
            "prior_attempts": [],
            "success_criteria": [],
            "unknowns": [],
            "summary_for_user_confirmation": "Scope expanded.",
            "confirm": True,
        },
        headers=headers,
    )
    assert edited.status_code == 200
    assert edited.json()["stale_stages"] == ["explore"]


def test_assistant_answers_grounded_mid_flow_query(
    make_client: Callable[..., TestClient],
) -> None:
    client = make_client(demo_mode=True)
    headers = _demo_login(client)
    projects = client.get("/api/v1/projects", headers=headers).json()
    sample = next(p for p in projects if "Campus Textbook Exchange" in p["title"])

    resp = client.post(
        f"/api/v1/projects/{sample['id']}/assistant",
        json={"message": "What's my biggest risk right now?", "active_stage": "challenge"},
        headers=headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    assert "Seniors still have intact textbooks" in body["reply"]
    assert len(body["suggested_prompts"]) >= 1
