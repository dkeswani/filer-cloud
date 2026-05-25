# filer-cloud

Filer Cloud is a hosted aggregation layer for the typed knowledge nodes produced
by [`@filer/cli`](https://github.com/dkeswani/filer) across multiple repos.
Customer developers and CI run the OSS CLI in each repo, generating `.filer/`
directories with constraints, dangers, decisions, security rules, and code
structure. A GitHub Action pushes these artifacts to the cloud on every merge
to main. The cloud ingests, persists, detects conflicts across repos, and
regenerates a canonical `WORKSPACE-GRAPH.md` per workspace.

Supervisory agents read this markdown file to answer cross-repo questions.
For deeper queries, an MCP server exposes five tools. There is no graph viewer,
no dashboard, no per-repo UI. The product is markdown files plus an MCP server
plus the minimal web app required to create workspaces and manage tokens.

## Status

| Milestone | Scope                                                           | Status      |
| --------- | --------------------------------------------------------------- | ----------- |
| M1        | Repo scaffold, Supabase migration, CI, env docs                 | ✅ Complete |
| M2        | GitHub OAuth, workspace creation, member management, token CRUD | Planned     |
| M3        | Ingestion API (`POST /v1/ingest`), diff, conflict detection     | Planned     |
| M4        | Markdown generator, Inngest function, Supabase Storage          | Planned     |
| M5        | GitHub Action (`filer-cloud-action`)                            | Planned     |
| M6        | MCP server, 5 tools                                             | Planned     |
| M7        | Stripe billing, trial logic, launch                             | Planned     |

## Architecture

```
Customer CI (filer/cli) → POST /v1/ingest → Postgres → Inngest → WORKSPACE-GRAPH.md
                                                                         ↓
                                                             Supervisory agent reads
```

Two non-negotiable design rules:

1. **Markdown is the canonical output.** `WORKSPACE-GRAPH.md` is the artifact.
   Postgres rows are an implementation detail with no user-facing surface.
2. **The cloud never runs an LLM.** All extraction happens in customer environments.
   The cloud ingests pre-validated JSON and generates markdown.

## Getting started

See [docs/getting-started.md](docs/getting-started.md) _(coming in M2)_.

## Environment variables

Copy `.env.example` to `.env.local` and fill in the values. See comments in that
file for where to find each value.

## License

Business Source License 1.1. See [LICENSE](LICENSE) for terms.
Auto-converts to Apache 2.0 on 2030-06-01. See [LICENSE-FAQ.md](LICENSE-FAQ.md)
for plain-language answers to common questions.
