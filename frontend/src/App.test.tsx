import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import App from "./App";

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Brainstorm auth and project workspace flow", () => {
  beforeEach(() => {
    window.sessionStorage.setItem("brainstorm_intro_seen", "1");
  });

  afterEach(() => {
    window.history.pushState({}, "", "/");
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("shows demo login when demo_mode is true and opens a newly created project", async () => {
    const project = {
      id: "11111111-1111-1111-1111-111111111111",
      title: "Campus Textbook Exchange",
      original_prompt: "Help first-year students trade used textbooks cheaply.",
      objective: null,
      status: "understand",
      context_confirmed: false,
      stale_stages: [],
      context_json: {},
      challenge_state_json: { assumptions: {} },
      counts: { options: 0, decisions: 0, execution_items: 0, workflow_runs: 0 },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const user = {
      id: "22222222-2222-2222-2222-222222222222",
      email: "demo@brainstorm.local",
      display_name: "Demo Thinker",
      is_demo: true,
      created_at: new Date().toISOString(),
    };

    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url === "/health") {
        return Promise.resolve(
          jsonRes({
            status: "ok",
            service: "Brainstorm API",
            environment: "development",
            demo_mode: true,
            ai_provider: "demo",
          }),
        );
      }
      if (url === "/api/v1/me") {
        return Promise.resolve(
          jsonRes({ error: { code: "UNAUTHORIZED", message: "Sign in", request_id: "r1" } }, 401),
        );
      }
      if (url === "/api/v1/auth/demo" && method === "POST") {
        return Promise.resolve(jsonRes(user));
      }
      if (url.startsWith("/api/v1/projects") && method === "GET" && !url.includes(project.id)) {
        return Promise.resolve(jsonRes([]));
      }
      if (url === "/api/v1/projects" && method === "POST") {
        return Promise.resolve(jsonRes(project, 201));
      }
      if (url === `/api/v1/projects/${project.id}` && method === "GET") {
        return Promise.resolve(jsonRes(project));
      }
      return Promise.resolve(jsonRes({}, 404));
    });

    render(<App />);

    const realButtons = await screen.findAllByRole("button", { name: /Start real session/i });
    await userEvent.click(realButtons[0]);

    await waitFor(() => {
      expect(screen.getByRole("dialog", { name: /New thinking session/i })).toBeInTheDocument();
    });

    await userEvent.type(screen.getByLabelText(/Session title/i), project.title);
    await userEvent.type(
      screen.getByLabelText(/What are you trying to make progress on/i),
      project.original_prompt,
    );
    await userEvent.click(screen.getByRole("button", { name: /Create session/i }));

    await waitFor(() => {
      expect(screen.getByDisplayValue(project.title)).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/Brainstorm AI Copilot/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Next: Explore/i })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: /Snapshot/i }));
    expect(screen.getByText(project.original_prompt)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /1\s*Understand/i })).toBeInTheDocument();
  });

  it("hides demo bypass button and shows Argon2id auth modal when demo_mode is false", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url === "/health") {
        return Promise.resolve(
          jsonRes({
            status: "ok",
            service: "Brainstorm API",
            environment: "production",
            demo_mode: false,
            ai_provider: "openai",
          }),
        );
      }
      return Promise.resolve(
        jsonRes({ error: { code: "UNAUTHORIZED", message: "Sign in", request_id: "r1" } }, 401),
      );
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /Start real session/i })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Explore sample demo/i })).not.toBeInTheDocument();
    });
    expect(screen.getAllByText(/Argon2id/i).length).toBeGreaterThan(0);
  });

  it("allows signed-in users to stay on the home page without redirecting", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url === "/health") {
        return Promise.resolve(
          jsonRes({
            status: "ok",
            service: "Brainstorm API",
            environment: "development",
            demo_mode: true,
            ai_provider: "demo",
          }),
        );
      }
      if (url === "/api/v1/me") {
        return Promise.resolve(
          jsonRes({
            id: "22222222-2222-2222-2222-222222222222",
            email: "demo@brainstorm.local",
            display_name: "Demo Thinker",
            is_demo: true,
            created_at: new Date().toISOString(),
          }),
        );
      }
      return Promise.resolve(jsonRes([]));
    });

    render(<App />);

    await screen.findByText(/AI thinking workspace that challenges your plan/i);
    expect(window.location.pathname).toBe("/");
    expect(screen.getAllByRole("button", { name: /Start real session/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: /Explore sample demo/i }).length).toBeGreaterThan(0);
  });

  it("lets new users step through the interactive demo preview and launch from a 1-click starter", async () => {
    const project = {
      id: "33333333-3333-3333-3333-333333333333",
      title: "Launch a weekend study group",
      original_prompt:
        "We want to run a focused weekend study group for 20 students preparing for placements, with zero budget and 4 weeks before interviews start. Should we build a custom tracker or start with a structured Discord channel?",
      objective: null,
      status: "understand",
      context_confirmed: false,
      stale_stages: [],
      context_json: {},
      challenge_state_json: { assumptions: {} },
      counts: { options: 0, decisions: 0, execution_items: 0, workflow_runs: 0 },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const user = {
      id: "22222222-2222-2222-2222-222222222222",
      email: "demo@brainstorm.local",
      display_name: "Demo Thinker",
      is_demo: true,
      created_at: new Date().toISOString(),
    };

    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url === "/health") {
        return Promise.resolve(
          jsonRes({
            status: "ok",
            service: "Brainstorm API",
            environment: "development",
            demo_mode: true,
            ai_provider: "demo",
          }),
        );
      }
      if (url === "/api/v1/me") {
        return Promise.resolve(
          jsonRes({ error: { code: "UNAUTHORIZED", message: "Sign in", request_id: "r1" } }, 401),
        );
      }
      if (url === "/api/v1/auth/demo" && method === "POST") {
        return Promise.resolve(jsonRes(user));
      }
      if (url === "/api/v1/projects" && method === "POST") {
        return Promise.resolve(jsonRes(project, 201));
      }
      if (url === `/api/v1/projects/${project.id}` && method === "GET") {
        return Promise.resolve(jsonRes(project));
      }
      return Promise.resolve(jsonRes({}, 404));
    });

    render(<App />);

    // Interactive demo preview starts on Stage 1 and steps cleanly to Stage 2
    expect(await screen.findByText(/Stage 1 · Understand/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Next: Explore/i }));
    expect(screen.getByText(/Stage 2 · Explore/i)).toBeInTheDocument();

    // Clicking a 1-click starter fills the inline input and launches straight into the workspace
    await userEvent.click(screen.getByRole("button", { name: /Weekend study group/i }));
    await userEvent.click(screen.getByRole("button", { name: /Start with this idea/i }));

    await waitFor(() => {
      expect(screen.getByDisplayValue(project.title)).toBeInTheDocument();
    });
  });
});
