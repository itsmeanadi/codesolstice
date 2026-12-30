export interface StarterIdea {
  id: string;
  label: string;
  title: string;
  prompt: string;
}

export const STARTER_IDEAS: readonly StarterIdea[] = [
  {
    id: "study-club",
    label: "Weekend study group",
    title: "Launch a weekend study group",
    prompt:
      "We want to run a focused weekend study group for 20 students preparing for placements, with zero budget and 4 weeks before interviews start. Should we build a custom tracker or start with a structured Discord channel?",
  },
  {
    id: "side-mvp",
    label: "Side-project MVP",
    title: "Ship a small SaaS MVP in 2 weeks",
    prompt:
      "I have an idea for a lightweight invoice reminder tool for solo freelancers, but only 10 hours a week to build. Should I ship a manual concierge version first or code the full web app?",
  },
  {
    id: "hackathon-stack",
    label: "Hackathon scope",
    title: "Scope a 36-hour hackathon prototype",
    prompt:
      "Our 3-person team wants to build an AI study planner for a 36-hour hackathon. We need to decide which core workflow to polish so judges can test it live without hitting broken features.",
  },
] as const;

export function deriveTitleFromPrompt(prompt: string): string {
  const cleaned = prompt.trim().replace(/\s+/g, " ");
  if (!cleaned) return "New thinking session";
  const firstSentence = cleaned.split(/[.!?\n]/)[0]?.trim() || cleaned;
  if (firstSentence.length <= 64) {
    return firstSentence;
  }
  const clipped = firstSentence.slice(0, 61).replace(/\s+\S*$/, "");
  return `${clipped || firstSentence.slice(0, 61)}...`;
}
