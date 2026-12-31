# Notes for coding agents

This repo is a flat collection of small, independent tools.

## Where things go

- **Browser tool**: one `html/kebab-case.html` file, with inline CSS and
  JavaScript. No build step and no React. Load libraries from a CDN with
  pinned versions.
- **Python script**: one `python/snake_case.py` file. Declare dependencies with
  PEP 723 inline metadata (`# /// script`) so `uv run` works with no setup.
- **Shell script**: one executable file in `bash/`.
- **Cloudflare service**: its own directory in `cloudflare/`, containing its own README, dependencies, config and tests.

## Rules

- Tools do not import from each other. All tools are independent. Prefer a little duplication to a shared library.
- Do not add a root-level package manifest for one tool's dependencies.
- List each tool in its directory's README, such as `python/README.md`. Give
  each single-file tool a `## filename` heading with a usage example, and link
  each service to its own README.
- Follow [DESIGN.md](DESIGN.md) for anything with a UI. Copy its styles into the tool.
- Keep secrets in environment variables or an ignored `.env` file.
- Commit each tool separately, so `git log -- <file>` is that tool's history.
