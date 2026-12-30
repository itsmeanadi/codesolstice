import { Card } from "../../components/ui/Card";

const PAGES = [
  {
    name: "Home (/)",
    role: "Quick overview of Brainstorm with two instant buttons: Start real session (blank workspace) or Explore sample demo (finished walkthrough).",
  },
  {
    name: "Projects (/projects)",
    role: "Your dashboard of saved thinking sessions. Search, archive, delete, or click Open on any card to pick up where you left off.",
  },
  {
    name: "Workspace center canvas",
    role: "The main step-by-step area showing Stages 1 to 5. Use the stage cards at the top or Previous/Next buttons at the bottom to move around.",
  },
  {
    name: "Brainstorm AI right pane",
    role: "Your live side-by-side chat grounded in the current project. As you finish a stage, new cards slide in from here. Switch to the Snapshot tab to check your original prompt and saved counts.",
  },
  {
    name: "Thinking Map & Export",
    role: "Open it from the workspace header to see all 5 stages connected on one screen, inspect user vs AI inputs, and copy or download the Markdown report.",
  },
  {
    name: "Account & auth (/settings)",
    role: "Shows whether you are in a no-login demo session or a signed-in account, which AI mode is active, and the security stack behind authentication.",
  },
] as const;

const STAGES = [
  {
    num: "01",
    title: "Understand: clarify the problem first",
    body: "Answer short, skippable questions one at a time until your objective, constraints, and unknowns look right. Edit the summary, then click Confirm context & explore.",
  },
  {
    num: "02",
    title: "Explore: compare different directions",
    body: "Brainstorm generates 3 to 4 distinct approaches with benefits, trade-offs, and prerequisites. Shortlist your favorites, edit wording, or set aside weak options.",
  },
  {
    num: "03",
    title: "Challenge: test what could go wrong",
    body: "Spot high-importance assumptions, direct counterarguments, risks, and missing evidence. Every big assumption includes a quick validation test to run before building.",
  },
  {
    num: "04",
    title: "Decide: make the final call yourself",
    body: "Compare up to 3 options against criteria you pick alongside best, base, and worst scenarios. AI frames trade-offs; you explicitly confirm the decision.",
  },
  {
    num: "05",
    title: "Execute: turn your choice into tasks",
    body: "Work through milestones, tasks, dependencies, and open questions generated from your decision. Mark tasks done, add new steps, or rename items inline.",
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
          A quick map of every page in the app and what to do inside each of the five stages.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-[20px] leading-snug text-ink-950">Which page does what</h2>
        <Card className="divide-y divide-border p-0">
          {PAGES.map((page) => (
            <div
              key={page.name}
              className="grid gap-1 px-6 py-4 sm:grid-cols-[210px_1fr] sm:items-baseline sm:gap-4"
            >
              <p className="text-[14px] font-medium text-ink-950">{page.name}</p>
              <p className="text-[14px] leading-relaxed text-ink-700">{page.role}</p>
            </div>
          ))}
        </Card>
      </section>

      <section className="space-y-3">
        <h2 className="text-[20px] leading-snug text-ink-950">The five thinking stages</h2>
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
                <h3 className="text-[18px] leading-snug text-ink-950">{item.title}</h3>
                <p className="mt-1 text-[14.5px] leading-relaxed text-ink-700">{item.body}</p>
              </div>
            </div>
          ))}
        </Card>
      </section>

      <Card className="border-[#e4c6cd] bg-subtle p-6">
        <h2 className="text-[17px] text-brand-700">Where outputs come from</h2>
        <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-700">
          Brainstorm labels user-provided facts separately from AI suggestions and marks Demo AI
          outputs clearly whenever no OpenAI key is active on the server. For medical, legal, or
          financial decisions, treat outputs as rough framing and consult qualified professionals.
        </p>
      </Card>
    </div>
  );
}
