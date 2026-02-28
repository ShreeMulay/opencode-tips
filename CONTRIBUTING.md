# Contributing to OpenCode Tips

Thanks for wanting to help! This project is community-maintained and welcomes contributions.

## How Tips Stay Current

Two mechanisms keep this project in sync with OpenCode:

1. **Automated sync (weekly)** - A GitHub Action runs every Monday, fetches the latest tips from OpenCode's source, and creates a PR if there are changes. New tips get added with placeholder descriptions that need human review.

2. **Community PRs** - Anyone can submit improvements to descriptions, fix typos, add missing keywords, or improve categorization.

## How to Contribute

### Improving a Description

The most valuable contribution is making tip descriptions more beginner-friendly.

1. Fork the repo
2. Edit `tips.json`
3. Find the tip you want to improve
4. Submit a PR

**Description style guide:**
- Write as if the reader has never used OpenCode before
- Explain what the feature does, not just what it is
- Use plain language — avoid jargon unless you define it
- Explain *why* someone would use this feature
- Keep it to 2-4 sentences
- Don't use emojis in descriptions

### Adding a New Tip

If you notice a tip that's missing from `tips.json`, add it:

```json
{
  "id": 100,
  "category": "input",
  "tip": "The actual tip text as it appears in OpenCode",
  "shortcut": "Ctrl+X N",
  "description": "Your beginner-friendly explanation here.",
  "keywords": ["relevant", "search", "terms"]
}
```

**Field reference:**

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `id` | number | yes | Next sequential integer |
| `category` | string | yes | Must match a category `id` from the categories array |
| `tip` | string | yes | Exact tip text from OpenCode source (without formatting tags) |
| `shortcut` | string or null | yes | Keyboard shortcut if applicable, null otherwise |
| `description` | string | yes | Beginner-friendly explanation (see style guide above) |
| `keywords` | string[] | yes | Search terms that help find this tip |

**Available categories:**
`input`, `agents`, `sessions`, `sharing`, `navigation`, `config`, `permissions`, `tools`, `commands`, `themes`, `models`, `cli`, `formatting`, `github`, `undoredo`, `other`

### Fixing a Bug in the UI

The frontend is vanilla HTML/CSS/JS with no build step:

```
index.html   — Page structure
style.css    — 3 themes + print + a11y
app.js       — Search, filter, expand, copy, theme switching
tips.json    — All tip data
```

To test locally:
```bash
python3 -m http.server 8888
# Open http://localhost:8888
```

### Reviewing Auto-Sync PRs

When the weekly sync finds new tips, it creates a PR with:
- New tips added with `category: "other"` and `description: "TODO: ..."`
- Removed tips flagged with `[REMOVED FROM SOURCE]`

To help: review the PR, fill in proper categories/descriptions/keywords, and approve.

## Code Style

- No build tools, no npm, no frameworks
- Vanilla JS (ES2020+), CSS custom properties for theming
- Keep it accessible (ARIA attributes, focus management, keyboard nav)
- Test all 3 themes when making CSS changes
- Test print styles if modifying layout

## Questions?

Open an issue or start a discussion. We're friendly.
