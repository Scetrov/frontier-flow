## graphify

This project uses a local knowledge graph at `graphify-out/` for architectural hubs, community structure, and cross-file relationships. The generated index, caches, reports, and query memory are intentionally ignored by Git and are not included in fresh clones.

Run commands from the repository root. If the Graphify CLI or `graphify-out/graph.json` is missing, use normal source-search tools instead and mention that graph-assisted navigation is unavailable. Do not install tools or trigger LLM-backed extraction automatically. An operator can build a local code-only index with `graphify extract . --code-only`, or rebuild a semantic index with their configured backend.

When the user types `/graphify`, use the Graphify skill if installed; otherwise use the CLI commands below.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- Treat graph results as navigation hints, not authoritative evidence: verify relevant source files before making changes, especially when the index may be stale.
- After modifying code, run `graphify update .` when the CLI and local index are available to refresh AST relationships without LLM extraction. Semantic relationships may still need an operator-requested rebuild.
- Keep all generated `graphify-out/` contents local; never force-add the index to commits.

## World Contracts v0 vs. v1 Views

- **Authorize & Simulate are hidden (v0 world only):** The `Authorize` and `Simulate` workflows (`AuthorizeView`, `TurretSimulationModal`, `useAuthorization`, `useTurretSimulation`, and v0 turret deployment helpers) target the legacy `world-contracts` v0 turret architecture and are **not currently available** in the primary UI navigation (`Header.tsx` / `App.tsx`).
- **Keep legacy components in place:** Do not delete those legacy v0 components unless explicitly requested; they are intentionally retained in the repository for potential future reuse as the product evolves.
- **Active authoring & deployment surface:** Primary navigation exposes `Visual`, `Code`, and `Deploy`, backed by Cycle 8 `world-contracts` v1 (`v1.1.26`) player flows and the two-step v1 owner deployment / hybrid external Walrus terminal workflow.
