import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BrandIntro } from "./BrandIntro";

describe("BrandIntro", () => {
  afterEach(() => {
    window.sessionStorage.clear();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("plays once per browser session and persists seen flag", () => {
    const { unmount } = render(<BrandIntro sessionKey="test_intro" />);

    expect(screen.getByRole("dialog", { name: /Brainstorm intro/i })).toBeInTheDocument();
    expect(screen.getByText(/Brainstorm/i)).toBeInTheDocument();
    expect(screen.getByText("Think beyond the first answer.")).toBeInTheDocument();
    expect(window.sessionStorage.getItem("test_intro")).toBe("1");

    unmount();

    // Second render in same session (simulating navigation back to / or refresh) stays hidden.
    render(<BrandIntro sessionKey="test_intro" />);
    expect(screen.queryByRole("dialog", { name: /Brainstorm intro/i })).not.toBeInTheDocument();
  });

  it("dismisses when clicking Skip intro", () => {
    vi.useFakeTimers();
    const onComplete = vi.fn();
    render(<BrandIntro sessionKey="skip_test" onComplete={onComplete} />);

    fireEvent.click(screen.getByRole("button", { name: /Skip intro/i }));

    act(() => {
      vi.advanceTimersByTime(600);
    });

    expect(screen.queryByRole("dialog", { name: /Brainstorm intro/i })).not.toBeInTheDocument();
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("dismisses on Escape key", () => {
    vi.useFakeTimers();
    render(<BrandIntro sessionKey="esc_test" />);

    expect(screen.getByRole("dialog", { name: /Brainstorm intro/i })).toBeInTheDocument();
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(screen.queryByRole("dialog", { name: /Brainstorm intro/i })).not.toBeInTheDocument();
  });

  it("auto-completes cleanly after hold and exit timings", () => {
    vi.useFakeTimers();
    const onComplete = vi.fn();
    render(<BrandIntro sessionKey="auto_test" onComplete={onComplete} />);

    act(() => {
      vi.advanceTimersByTime(2200);
    });
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(screen.queryByRole("dialog", { name: /Brainstorm intro/i })).not.toBeInTheDocument();
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("skips intro completely when prefers-reduced-motion is reduce", () => {
    vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    render(<BrandIntro sessionKey="reduced_test" />);
    expect(screen.queryByRole("dialog", { name: /Brainstorm intro/i })).not.toBeInTheDocument();
  });
});
