import { Card } from "../../components/ui/Card";

const PRINCIPLES = [
  {
    title: "Understand before proposing",
    body: "Brainstorm asks focused, skippable questions one at a time until your objective, constraints, and unknowns are clear.",
  },
  {
    title: "Explore multiple directions",
    body: "Instead of pushing a single answer, each project explores 3–5 materially different paths with benefits and trade-offs.",
  },
  {
    title: "Challenge respectfully",
    body: "Assumptions, evidence gaps, risks, and counterarguments are separated clearly from confirmed facts.",
  },
  {
    title: "You own every decision",
    body: "AI suggestions never automatically become decisions. You set comparison criteria, inspect uncertainty, and confirm the path.",
  },
  {
    title: "Turn choices into action",
    body: "Confirmed decisions convert into editable milestones, tasks, dependencies, and unresolved questions without invented deadlines.",
  },
] as const;

export function HelpPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-ink-950">
          How Brainstorm works
        </h1>
        <p className="mt-1 text-sm text-ink-700">
          A calm, five-stage workflow designed to strengthen independent thinking rather than replace
          it.
        </p>
      </div>

      <div className="space-y-3">
        {PRINCIPLES.map((item, idx) => (
          <Card key={item.title} className="p-5">
            <div className="flex gap-3">
              <span className="text-sm font-semibold text-brand-700">{idx + 1}</span>
              <div>
                <h2 className="text-base font-semibold text-ink-950">{item.title}</h2>
                <p className="mt-1 text-sm text-ink-700">{item.body}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="bg-rose-50 p-5">
        <h2 className="text-sm font-semibold text-brand-900">Safety and boundaries</h2>
        <p className="mt-1 text-sm text-ink-700">
          Brainstorm distinguishes user-provided facts, externally sourced facts, assumptions,
          hypotheses, and AI suggestions. For medical, legal, or financial decisions, use the
          output only as general framing and consult qualified professionals.
        </p>
      </Card>
    </div>
  );
}
