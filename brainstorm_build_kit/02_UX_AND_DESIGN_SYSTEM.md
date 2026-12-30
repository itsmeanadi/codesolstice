# 02 — UX & Design System

## 1. Visual direction
Create a calm, intelligent, editorial workspace. It should feel like a thoughtful product studio or research notebook — not a generic chatbot, neon AI dashboard or gamified productivity app.

The supplied proposal uses a burgundy/red and blush palette with white backgrounds and dark text. Preserve that identity while making the interface more refined and usable.

## 2. Color tokens
Use CSS variables / Tailwind theme tokens. Keep contrast accessible.

| Token | Hex | Usage |
|---|---|---|
| `brand-900` | `#7F1830` | Deep burgundy, strong emphasis |
| `brand-700` | `#A52B45` | Primary brand |
| `brand-600` | `#B63A50` | Primary buttons / active states |
| `brand-100` | `#F8E5E7` | Soft brand surfaces |
| `rose-200` | `#F4C2C1` | Secondary accents |
| `rose-50` | `#FFF6F4` | Warm tinted background |
| `ink-950` | `#171417` | Main text |
| `ink-700` | `#494148` | Secondary text |
| `ink-500` | `#746B72` | Muted labels |
| `surface` | `#FFFFFF` | Cards and panels |
| `canvas` | `#FAF8F7` | App background |
| `border` | `#E9DFE1` | Dividers and borders |
| `success` | `#237A57` | Confirmed/success |
| `warning` | `#9A5B12` | Caution |
| `danger` | `#B42335` | Errors / destructive |

Do not use burgundy text on burgundy backgrounds. Ensure body text meets WCAG AA contrast. Use success/warning/danger colors only for semantic states.

## 3. Typography
- Preferred: `Inter` or `Geist Sans` for interface.
- Optional editorial heading: `DM Serif Display` only for large marketing/landing headings; not for dense app UI.
- Body: 14–16px; line-height 1.5–1.65.
- Page title: 28–32px desktop, 24px mobile.
- Section title: 18–22px.
- Avoid all-caps for long labels.
- Use consistent weights; avoid excessive bolding.

## 4. Layout
### App shell
- Desktop: left sidebar 240–260px; main content max-width 1100px.
- Mobile: sidebar becomes a drawer; bottom or top navigation must remain usable.
- Main canvas warm off-white; cards white with subtle border and restrained shadow.
- 8px spacing scale; 12–16px card radius; 10–12px control radius.
- No unnecessary glassmorphism, gradients, glowing borders or oversized rounded pills.

### Navigation
- Logo / Brainstorm
- Projects
- New thinking session
- Help / How it works
- Account / settings

### Project workspace
Header:
- Project title and editable status
- Save state
- Export report action

Main area:
- Stage progress: Understand → Explore → Challenge → Decide → Execute
- Conversation / guided work area
- Context / thinking map side panel on desktop
- Stage-specific structured cards

## 5. Key screens
1. **Landing / sign-in:** concise promise, example workflow, sign-in or demo entry.
2. **Projects dashboard:** recent projects, status, last updated, create project.
3. **New project:** problem/idea/decision input and optional project type.
4. **Understand:** one adaptive question at a time; show progress and Skip.
5. **Context summary:** editable objective, knowledge, constraints, attempts and unknowns.
6. **Explore:** 3–5 option cards with distinct approaches, rationale, benefits, trade-offs and open questions.
7. **Challenge:** assumptions, evidence gaps, risks, counterarguments and questions.
8. **Decide:** comparison matrix, user-defined criteria, scenario analysis and explicit user confirmation.
9. **Execute:** milestones, tasks, dependencies, owner (optional), due date (optional), unresolved questions.
10. **Thinking map / report:** objective, context, options, assumptions, decision rationale, plan and open questions.

## 6. Interaction rules
- Ask one high-value question at a time. Do not present a giant questionnaire.
- Always provide Skip / Not sure where appropriate.
- Show why a question matters when it is not obvious.
- Allow users to edit AI-generated summaries and options.
- Never auto-select an option or mark a decision final without user confirmation.
- Preserve the user's original wording alongside normalized summaries.
- Provide Back / Continue navigation without losing work.
- Autosave with a visible saved / saving / failed indicator.
- Make destructive actions confirmable and recoverable where practical.
- Use skeletons for loading; never leave a blank panel.
- Stream AI responses only if partial output remains coherent; otherwise show a clear loading state.
- Keyboard accessible: visible focus, logical tab order, Enter/Space activation, Escape closes dialogs.
- Respect reduced-motion preferences.

## 7. Components to build
- `AppShell`, `Sidebar`, `MobileNav`
- `ProjectCard`, `ProjectStatus`, `CreateProjectDialog`
- `StageStepper`, `StageHeader`
- `ChatComposer`, `MessageBubble`, `QuestionCard`
- `ContextSummaryEditor`
- `OptionCard`, `OptionComparison`
- `AssumptionCard`, `RiskCard`, `EvidenceBadge`
- `DecisionMatrix`, `ScenarioPanel`, `ConfirmDecisionDialog`
- `MilestoneTimeline`, `TaskItem`, `DependencyBadge`
- `ThinkingMap`, `ReportPreview`
- `SaveIndicator`, `EmptyState`, `ErrorState`, `LoadingSkeleton`, `Toast`

## 8. UX copy examples
- Primary CTA: “Start thinking”
- Empty state: “A rough idea is enough to begin.”
- Context prompt: “What are you trying to make progress on?”
- Uncertainty: “We don't have enough information to verify this yet.”
- Challenge intro: “Let's pressure-test this before committing.”
- Decision confirmation: “Is this the direction you want to pursue?”
- Execution CTA: “Turn this decision into a plan”
- Footer principle: “You stay in control of every decision.”

Avoid copy such as “The AI knows best”, “Guaranteed answer”, “Perfect decision” or “100% accurate”.
