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

## Getting started

See [docs/getting-started.md](docs/getting-started.md) for setup instructions.

## License

Business Source License 1.1. See [LICENSE](LICENSE) for terms.
Auto-converts to Apache 2.0 on 2030-06-01. See [LICENSE-FAQ.md](LICENSE-FAQ.md)
for plain-language answers to common questions.
