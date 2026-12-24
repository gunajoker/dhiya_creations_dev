# Website-Building Agents

## Recommendation: 4 agents

| # | Agent | Job | Edits site files? |
|---|-------|-----|-------------------|
| 1 | `site-planner` | Goal, audience, sitemap, section list, design direction -> `docs/site-plan.md` | No |
| 2 | `site-builder` | HTML, CSS, responsive layout, JS | **Yes (only one)** |
| 3 | `content-seo` | Copy, titles, meta descriptions, alt text | Text/metadata only |
| 4 | `site-qa` | Playwright tests, links, responsive, accessibility | No (writes `tests/`) |

Agent definitions live in [.claude/agents/](.claude/agents/).

A fifth, `docs-keeper`, is a support agent: it only edits markdown and keeps the folder READMEs and the root README in sync after every change. It is not a build stage, so the core recommendation stays at 4.

## Why 4, not 1 or 8

- **One agent** doing everything mixes planning, coding and self-review; it tends to skip checking its own work.
- **Four** matches the real stages (plan -> build -> write -> verify). Each has a narrow job, limited tools and a clear hand-off, and only one can change code, so edits never conflict.
- **More than ~5** (separate CSS, JS, SEO, accessibility, performance agents) adds hand-off overhead and token cost with little gain for a site this size.

**Scaling down:** for a small tweak, use `site-builder` alone. For a one-page site, merge `site-planner` into your own brief and run builder -> QA.
**Scaling up:** add a `site-design` agent (visual/brand) or `site-a11y` only if the site grows to many pages.

## Workflow

```
site-planner  ->  site-builder  <->  content-seo
                       |
                   site-qa  --(failures)-->  site-builder
```

1. `site-planner` writes `docs/site-plan.md`.
2. `site-builder` implements it; `content-seo` supplies/polishes copy and metadata.
3. `site-qa` runs Playwright and static checks and reports.
4. Failures go back to `site-builder`; repeat until QA passes.

## How to use

In Claude Code, ask in plain language, or name the agent:

- "Use site-planner to plan a landing page for my Playwright course."
- "Use site-builder to implement docs/site-plan.md."
- "Use content-seo to improve the hero and FAQ copy."
- "Use site-qa to test the site on mobile and desktop."

Run `/agents` to confirm all four are listed (restart the session if they do not appear).

## Notes

- The current stack is plain HTML/CSS/JS (index.html, styles.css, script.js). `site-builder` is told not to add a framework unless you ask; edit its file to change that.
- None of the agents invent prices, testimonials or statistics; they leave `TODO` placeholders for you to fill.
