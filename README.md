# Startup Expansion Planner

> **Simulation tool built for application purposes.** Personal project, not affiliated with Anthropic or any company shown.

**An expansion-planning tool for an account executive who grows AI-native startups on Claude. Built with Claude Code, running on the Claude API.**

[**Live demo →**](https://startup-expansion-planner.vercel.app)

Type the name of an AI-native startup. Get back a sourced expansion strategy:

1. **Snapshot and what they build**: product, stage, team, customers, how AI shows up in the product, and public signals about the models they use. Every fact carries its source.
2. **AI maturity and strategic priorities**, from public sources.
3. **Where Claude goes deeper**: 5 to 7 use cases across the Claude API, Claude Code and Claude for Work, each with its usage driver, on a value × feasibility matrix.
4. **Stakeholder map** and a **12-month expansion plan** (land, expand, scale).
5. **Usage-based commitment**: how to structure a multi-surface agreement, when to propose it, the assumptions, and three scenarios (Conservative, Base, Upside) in tokens and seats. A calculator turns them into an annual value with **your own prices**: nothing is pre-filled.
6. **Competitive defence** (value answers, never discounts), adoption metrics, risks, questions to validate and a 30/60/90-day plan.

Facts and hypotheses are labelled apart. When something is not public, the planner says so instead of guessing. Export to Markdown or PDF.

## How it works

```
startup ─▶ Claude (Messages API) ─▶ web search tool ─▶ JSON checked against schema.json ─▶ expansion strategy
```

- `index.html`, `styles.css`, `app.js`: static front end, no build step.
- `api/plan.js`: Vercel function. Calls the Messages API with the `web_search` server tool using plain `fetch` (zero npm dependencies), continues the turn if the API pauses it, and checks the JSON against `schema.json`.
- `prompts/system.md`: the playbook (sourcing rules, the three surfaces, how to size a commitment).
- `data/plans/demo-lumen.json`: a fictional demo that opens without an API key.

## Run it on Vercel

1. Import the repo in Vercel (framework preset: Other, no build).
2. Set `ANTHROPIC_API_KEY` and `ACCESS_CODE`. Live generation is closed without an access code; the demo stays open.
3. Optional: `CLAUDE_MODEL`, `RATE_LIMIT_PER_HOUR`.

## Limits

Public sources only, so private usage, contracts and prices are never known. Commitment scenarios are sizing hypotheses built on stated assumptions, not quotes.

Built by [Mehdi Zerraf](https://www.linkedin.com/in/mehdi-zerraf), pair-programming with Claude Code: Claude wrote and tested the code with me, from the API route to the commitment calculator.
