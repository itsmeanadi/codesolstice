import { Card } from "../../components/ui/Card";

const STAGES = [
  {
    num: "01",
    title: "Understand before proposing",
    body: "Brainstorm asks focused, skippable questions one at a time until your objective, constraints, and unknowns are clear.",
  },
  {
    num: "02",
    title: "Explore multiple directions",
    body: "Instead of pushing a single answer, each project explores 3–4 materially different paths with benefits and trade-offs.",
  },
  {
    num: "03",
    title: "Challenge assumptions",
    body: "Assumptions, evidence gaps, risks, and counterarguments are separated clearly from confirmed facts.",
  },
  {
    num: "04",
    title: "You own every decision",
    body: "AI suggestions never automatically become decisions. You set comparison criteria, inspect uncertainty, and confirm the path.",
  },
  {
    num: "05",
    title: "Turn choices into action",
    body: "Confirmed decisions convert into editable milestones, tasks, dependencies, and unresolved questions without invented deadlines.",
  },
] as const;

export function HelpPage() {
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-[32px] leading-tight tracking-tight text-ink-950 sm:text-[38px]">
          How Brainstorm works
        </h1>
        <p className="mt-1.5 text-[15px] text-ink-500">
          Five structured stages designed to pressure-test your thinking before committing to an
          execution plan.
        </p>
      </div>

      <Card className="divide-y divide-border p-0">
        {STAGES.map((item) => (
          <div
            key={item.num}
            className="grid gap-1.5 p-6 sm:grid-cols-[44px_1fr] sm:gap-4"
          >
            <span className="font-mono text-xs font-medium text-brand-700 sm:pt-1">
              {item.num}
            </span>
            <div>
              <h2 className="text-[19px] leading-snug text-ink-950">{item.title}</h2>
              <p className="mt-1 text-[14.5px] leading-relaxed text-ink-700">{item.body}</p>
            </div>
          </div>
        ))}
      </Card>

      <Card className="border-[#e4c6cd] bg-subtle p-6">
        <h2 className="text-[17px] text-brand-700">Safety and boundaries</h2>
        <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-700">
          Brainstorm distinguishes user-provided facts, assumptions, hypotheses, and AI
          suggestions. For medical, legal, or financial decisions, treat outputs only as general
          framing and consult qualified professionals.
        </p>
      </Card>
    </div>
  );
}
