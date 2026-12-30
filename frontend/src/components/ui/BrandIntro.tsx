import { useCallback, useEffect, useState, type CSSProperties } from "react";

const DEFAULT_SESSION_KEY = "brainstorm_intro_seen";
const HOLD_MS = 2150;
const EXIT_MS = 540;

export interface BrandIntroProps {
  sessionKey?: string;
  forcePlay?: boolean;
  onComplete?: () => void;
}

function shouldShowIntro(sessionKey: string, forcePlay: boolean): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return false;
    }
  } catch {
    // Continue if matchMedia is unavailable
  }
  if (forcePlay) {
    return true;
  }
  try {
    return window.sessionStorage.getItem(sessionKey) !== "1";
  } catch {
    return false;
  }
}

function markIntroSeen(sessionKey: string) {
  try {
    window.sessionStorage.setItem(sessionKey, "1");
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function BrandIntro({
  sessionKey = DEFAULT_SESSION_KEY,
  forcePlay = false,
  onComplete,
}: BrandIntroProps) {
  const [visible, setVisible] = useState(() => shouldShowIntro(sessionKey, forcePlay));
  const [exiting, setExiting] = useState(false);

  const dismiss = useCallback(() => {
    markIntroSeen(sessionKey);
    setExiting((prev) => {
      if (prev) return prev;
      return true;
    });
  }, [sessionKey]);

  useEffect(() => {
    if (!visible) {
      return;
    }
    markIntroSeen(sessionKey);

    const holdTimer = window.setTimeout(() => {
      setExiting(true);
    }, HOLD_MS);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        dismiss();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(holdTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [visible, sessionKey, dismiss]);

  useEffect(() => {
    if (!exiting) {
      return;
    }
    const finishTimer = window.setTimeout(() => {
      setVisible(false);
      onComplete?.();
    }, EXIT_MS);
    return () => window.clearTimeout(finishTimer);
  }, [exiting, onComplete]);

  if (!visible) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-label="Brainstorm intro"
      aria-hidden={exiting || undefined}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#171417] px-6 text-[#faf8f7] ${
        exiting ? "bs-intro-exit pointer-events-none" : "pointer-events-auto"
      }`}
    >
      {/* Subtle centerpiece: single dot expands into Brainstorm's 4-dot geometric mark */}
      <div className="flex flex-col items-center text-center">
        <div className="relative h-10 w-10" aria-hidden="true">
          <span
            className="bs-intro-dot absolute top-1/2 left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#faf8f7]"
            style={{ "--dx": "-9px", "--dy": "-9px" } as CSSProperties}
          />
          <span
            className="bs-intro-dot absolute top-1/2 left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#a82644]"
            style={{ "--dx": "9px", "--dy": "-9px" } as CSSProperties}
          />
          <span
            className="bs-intro-dot-muted absolute top-1/2 left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#faf8f7]"
            style={{ "--dx": "-9px", "--dy": "9px" } as CSSProperties}
          />
          <span
            className="bs-intro-dot absolute top-1/2 left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#faf8f7]"
            style={{ "--dx": "9px", "--dy": "9px" } as CSSProperties}
          />
        </div>

        {/* Hairline burgundy rule */}
        <div
          aria-hidden="true"
          className="bs-intro-rule mt-6 h-[1px] w-16 bg-[#a82644]"
        />

        {/* Wordmark masked reveal */}
        <div className="mt-5 overflow-hidden py-1">
          <span
            className="bs-intro-wordmark block pl-[0.16em] text-[28px] leading-none font-normal uppercase text-[#faf8f7] sm:text-[38px]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Brainstorm
          </span>
        </div>

        {/* Tagline reveal */}
        <p className="bs-intro-tagline mt-3.5 text-[14px] text-[#c8bfc3] sm:text-[15.5px]">
          Think beyond the first answer.
        </p>
      </div>

      {/* Quiet Skip Intro control */}
      <button
        type="button"
        onClick={dismiss}
        className="dt-btn absolute right-5 bottom-5 inline-flex min-h-[40px] cursor-pointer items-center rounded-[8px] px-3.5 text-[13px] font-medium text-[#b8afb4] transition-colors hover:bg-[#241f22] hover:text-[#faf8f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e6a3b0] sm:right-8 sm:bottom-7"
      >
        Skip intro
      </button>
    </div>
  );
}
