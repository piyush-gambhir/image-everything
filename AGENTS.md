<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

## Project Operations & Gotchas

- **Default branch:** `main`.
- **Hosting:** **static Cloudflare Worker only** at `projects.piyushgambhir.com/image-everything` (**no API is hosted**; do not deploy `backend/`).
- **Manual deploy only:** Merging to `main` does **NOT** auto-deploy. From `web/`:
  ```bash
  CLOUDFLARE_ACCOUNT_ID=<piyushgambhir-account-id> pnpm run deploy
  ```
  - Always include **`run`** (`pnpm run deploy`, NOT `pnpm deploy`, which is pnpm's built-in packaging command).
  - Run `wrangler whoami` and pick the `piyushgambhir` account (the login has multiple accounts belonging to other businesses).
- **Shared hub safety:** Other workers on `projects.piyushgambhir.com` outside `web/wrangler.jsonc` are NOT part of this repo — **never delete or modify them**.
- **Next.js static export:** Keep `output: 'export'`, `trailingSlash: true`, `images: { unoptimized: true }`, and `basePath` driven by `NEXT_PUBLIC_BASE_PATH`. Never hardcode root-relative `/asset.png` without basePath.
- **Vitest / RAM safety:** On 14 GiB dev boxes with background servers, cap workers (`maxWorkers: 2`) and reuse jsdom (`pool: 'vmForks'` with `vmMemoryLimit`, or `pool: 'vmThreads'`). Preserve per-file isolation (never set `isolate: false`).
- **Git & SSH signing:** Never bypass signing or hooks (`--no-gpg-sign`, `--no-verify`, `commit.gpgsign=false`). If SSH signing fails (`No private key found`), tell the user to run `SSH_AUTH_SOCK=/run/user/$(id -u)/openssh_agent ssh-add`.
- **Docker:** Always use `--frozen-lockfile` and avoid legacy `pnpm deploy` (re-resolves ranges).
