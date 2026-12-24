[<- Back to .claude](../README.md)

# agents

Claude Code sub-agent definitions. Each file is one agent. See [WEBSITE_AGENTS.md](../../WEBSITE_AGENTS.md) for the workflow.

| File | Description |
|------|-------------|
| `site-planner.md` | Plans goal, audience, sitemap and sections; writes `docs/site-plan.md` |
| `site-builder.md` | Implements HTML, CSS and JS; the only agent that edits site files |
| `content-seo.md` | Writes copy, titles, meta descriptions and alt text |
| `site-qa.md` | Runs Playwright and static checks; reports failures |
| `docs-keeper.md` | Keeps every folder README and the root README in sync after changes |
