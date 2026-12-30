# 01 — Product Brief

## 1. Product identity
- Working name: **Brainstorm**
- Event: CodeSolstice
- Team: Merge-Conflicts
- Institution: Institute of Engineering & Technology, DAVV
- Problem statement: **Think, Don't Just Ask**
- Core line: **Not another AI that solves the problem for you — an AI that helps you think it through.**

## 2. Problem
AI makes answers instant, but instant answers do not guarantee independent thinking. Users can receive solutions without carefully examining assumptions, evidence, risks or alternatives. The product gap is not answer generation; it is helping people understand, question and independently evaluate an answer or decision.

The proposal identifies students, entrepreneurs, professionals and general problem-solvers as target users.

## 3. Product promise
Move a user from an incomplete thought to a reasoned, user-owned action plan through a continuous five-step process:

1. **Understand first** — discover the user's objective, existing knowledge, constraints, prior attempts and missing information.
2. **Explore possibilities** — generate multiple directions instead of prescribing one answer.
3. **Challenge thinking** — question assumptions, inspect evidence, identify risks and introduce counterarguments.
4. **Evaluate decisions** — compare alternatives, trade-offs and hypothetical scenarios.
5. **Turn ideas into action** — create a practical roadmap and track unresolved questions.

## 4. Main modules from the proposal
### Context Engine
Extracts goals, existing knowledge, constraints and past attempts; identifies missing information.

### Project Memory
Preserves the original objective, key insights, assumptions and decisions throughout a project.

### Exploration Engine
Generates multiple possibilities and alternative approaches based on the user's context.

### Critical Evaluator
Challenges assumptions, examines supporting evidence, identifies risks and introduces counterarguments.

### Decision Simulator
Compares alternatives, evaluates trade-offs and explores hypothetical best/base/worst cases.

### Execution Mentor
Converts user-selected decisions into actionable tasks, milestones and dependencies while tracking unresolved questions.

## 5. Primary users and jobs-to-be-done
- **Students:** develop project ideas and strengthen independent problem-solving.
- **Entrepreneurs:** examine business assumptions, opportunities and risks before investing.
- **Professionals:** evaluate alternatives and make better-reasoned decisions.
- **Problem-solvers:** transform uncertainty into structured thinking and actionable steps.

## 6. MVP scope
Build one polished end-to-end workflow for a general project/decision.

### Must have
- Authentication or a clearly documented demo-user mode.
- Create, list, open and archive a project.
- Guided context discovery with one question at a time and a skip option.
- Structured context summary editable by the user.
- Generate 3–5 distinct possible directions.
- User selects, edits or rejects directions.
- Critical review: assumptions, evidence gaps, risks, counterarguments and open questions.
- Compare up to three alternatives with transparent criteria and trade-offs.
- Best/base/worst-case scenario prompts (qualitative in MVP; no fake numerical forecasts).
- User-confirmed decision record.
- Execution plan with milestones, tasks, dependencies and unresolved questions.
- Persistent project memory / thinking map.
- Export or copy a concise final report.
- Loading, empty, error, retry and rate-limit states.

### Nice to have after the core flow
- Optional web research with source links and source-quality labels.
- File uploads and document-grounded analysis.
- Multiple language support.
- Collaboration and sharing.
- Specialist modes such as codebase/GitHub review.

### Explicitly out of scope for MVP
- Autonomous agents that take actions on the user's behalf.
- Financial, medical or legal recommendations presented as authoritative advice.
- Automatic execution of plans in third-party services.
- Social feeds, leaderboards, streak pressure or gamification.
- Fine-tuning or training a foundation model.
- Complex multi-agent orchestration.
- Guaranteed factual verification without traceable sources.

## 7. Success measures
Track product behaviour, not vanity metrics:
- Percentage of projects completing context discovery.
- Percentage of sessions where users inspect more than one direction.
- Percentage of critical reviews where users respond to or edit an assumption.
- Percentage of projects reaching a user-confirmed decision.
- Percentage of decisions converted into an execution plan.
- User-rated usefulness and clarity after a session.
- AI response latency, error rate and cost per completed workflow.

Do not optimize for maximum chat messages or time spent. The goal is better thinking and useful progress.

## 8. Product principles
1. User agency over AI authority.
2. Questions before recommendations when context is missing.
3. Multiple options before a single recommendation.
4. Challenge respectfully, never performatively.
5. Distinguish facts, assumptions, hypotheses and opinions.
6. Evidence links whenever external research is used.
7. No fabricated citations, statistics or certainty.
8. Make uncertainty visible.
9. Keep questions adaptive, limited and skippable.
10. End with a useful next step, not endless conversation.
