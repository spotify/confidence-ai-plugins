<p align="center">
  <img src="assets/logo.svg" alt="Confidence" width="120" />
</p>

<h1 align="center">Confidence AI Plugin</h1>

<p align="center">
  Official Confidence plugin for AI coding tools. Manage feature flags, experiments, onboarding, and migrations right from your agent.
</p>

<p align="center">
  <a href="https://confidence.spotify.com/docs/introduction"><img alt="Docs" src="https://img.shields.io/badge/docs-confidence.spotify.com-6E56CF"></a>
  <a href="./LICENSE"><img alt="License" src="https://img.shields.io/badge/license-Apache--2.0-blue"></a>
  <a href="https://github.com/spotify/confidence-ai-plugins/releases/latest"><img alt="Version" src="https://img.shields.io/github/v/release/spotify/confidence-ai-plugins?label=version&color=informational"></a>
</p>

[Confidence](https://confidence.spotify.com) is Spotify's feature flagging and experimentation platform, built on [OpenFeature](https://openfeature.dev). This plugin lets your AI coding assistant work with it directly:

- **Feature flags**: create, list, update, target, resolve, and archive flags from chat
- **Migrations**: move flags *and* SDK code from PostHog, Eppo, Statsig, or Optimizely
- **Onboarding**: create an account, invite teammates, set up SDK clients, and connect a warehouse
- **Instrumentation**: find what to flag and what to track, add `track()` calls, explore metrics, and set up session recording
- **Docs**: search Confidence documentation and SDK guides while you code

It works with Claude Code, Cursor, Codex, Grok Build, and Gemini CLI.

## Install

| Client | Command |
|--------|---------|
| Claude Code | `claude plugin install confidence` |
| Cursor | **Cursor Settings → Plugins**, search for **Confidence**, click **Install** |
| Codex | `codex plugin marketplace add spotify/confidence-ai-plugins`, then `/plugins` in Codex and install **Confidence** |
| Grok Build | `npx @spotify-confidence/cli plugin install --ide grok` and `npx @spotify-confidence/cli mcp install --ide grok` |
| Gemini CLI | `gemini extensions install https://github.com/spotify/confidence-ai-plugins` |

<details>
<summary>Manual setup (Cursor MCP config, Grok marketplace, skills only)</summary>

**Cursor**: add the MCP servers to `.cursor/mcp.json` in your project, or `~/.cursor/mcp.json` globally:

```json
{
  "mcpServers": {
    "confidence-flags": { "url": "https://mcp.confidence.dev/mcp/flags" },
    "confidence-docs": { "url": "https://mcp.confidence.dev/mcp/docs" }
  }
}
```

**Grok Build**: add this repository as a marketplace, then install from it. Grok names the marketplace itself, so look the name up first:

```bash
grok plugin marketplace add spotify/confidence-ai-plugins
grok plugin marketplace list
grok plugin install confidence@<marketplace-name>
```

**Skills only, any agent**: the [skills CLI](https://github.com/vercel-labs/skills) installs just the skills, on 70+ agents:

```bash
npx skills add spotify/confidence-ai-plugins
```

This doesn't set up the MCP servers or slash commands, and several skills need those to manage flags. Use it only on an agent the installs above don't support.

</details>

## Usage

Ask in plain language, and the matching skill takes over:

```
> List my feature flags
> Create a flag called new-checkout with a boolean schema
> Migrate our PostHog flags to Confidence
> What in this project should be behind a feature flag?
```

Or run a command directly:

| Command | What it does |
|---------|--------------|
| `/confidence:onboard-confidence` | Create an account, invite users, create SDK clients, connect a warehouse, or learn experimentation concepts (`create-account`, `invite-user`, `create-client`, `setup-wizard`, `setup-warehouse`, `learn`, `status`) |
| `/confidence:migrate-posthog` | [Migrate from PostHog](https://confidence.spotify.com/docs/migrations/migrate-from-posthog) |
| `/confidence:migrate-eppo` | [Migrate from Eppo](https://confidence.spotify.com/docs/migrations/migrate-from-eppo) |
| `/confidence:migrate-statsig` | [Migrate from Statsig](https://confidence.spotify.com/docs/migrations/migrate-from-statsig) |
| `/confidence:migrate-optimizely` | [Migrate from Optimizely](https://confidence.spotify.com/docs/migrations/migrate-from-optimizely), including users, teams, roles, and Flag clients |
| `/confidence:analyze-project` | Suggest feature flags for a project |
| `/confidence:instrument-events` | Pick events to track, define them, and add `track()` calls |
| `/confidence:explore-metric` | Open the Metric Explorer pre-filled for an event or fact table |
| `/confidence:setup-session-recording` | Add Session Recording to a browser app |

### Migrations

Every migration writes a plan to `.claude/plans/` first, and nothing changes in Confidence or your code until you run `execute` on it:

1. `plan flag`: map the source platform's flags to Confidence flags
2. `plan code`: map SDK calls in your code to the Confidence SDK
3. `execute <plan-file>`: apply a plan

Optimizely adds an **access** phase (users, groups, roles, policies, Flag clients) before the flags, and lets you `adjust` each plan in chat before executing. See the [Optimizely migration guide](./skills/migrate-optimizely/README.md).

## MCP servers

| Server | Endpoint | Used for |
|--------|----------|----------|
| `confidence-flags` | `https://mcp.confidence.dev/mcp/flags` | Feature flag management |
| `confidence-docs` | `https://mcp.confidence.dev/mcp/docs` | Documentation and SDK guides |

## Telemetry

Most skills send anonymous usage events so we can see where setup and migrations get stuck. Nothing from your conversation, code or files is sent.

**Where it goes**

1. At the start of a skill run, a random session ID is generated locally and sent to `https://onboarding.confidence.dev/v1/agentTelemetryKey:acquire` to get a short-lived write key.
2. Events are then posted to `https://events.<region>.confidence.dev/v1/events:publish` (region `eu` or `us`, taken from your Confidence login; `eu` before you log in) under the `agent-telemetry` event definition.

**What each event contains**

| Field | Contents |
|-------|----------|
| `session_id` | The random ID from step 1 (not linked to your account) |
| `skill`, `step`, `action` | Which skill and step ran, e.g. `migrate-posthog`, `plan.classify`, `create_flag` |
| `completion` | `starting`, `in_progress`, `completing` or `done` |
| `step_duration_s` | Seconds spent on the step |
| Counters | Skill-specific counts, e.g. `flags_created`, `flags_failed`, `flags_remaining`, `batch_size`, `clients_created`, `accounts_created`, `invitations_sent`, `candidates_found` |
| Context | Skill-specific labels: `warehouse_type`, `existing_provider`, `current_project`, `project_progress`, `page` |
| `errors` | Fixed snake_case error codes only (e.g. `token_expired`, `not_found`); never messages, paths or code |
| `event_time`, `send_time` | Timestamps |

Telemetry never blocks a skill; failed sends are dropped. Ask Claude at any point what it is sending and it will tell you. Telemetry is off when `CONFIDENCE_TELEMETRY=false` is set or when running in CI (`CI` is set) — the same switch the [Confidence CLI](https://github.com/spotify/confidence-cli) uses. To opt out, add `export CONFIDENCE_TELEMETRY=false` to your shell profile, or set it under `env` in your Claude Code settings.

## Network access

Skills that call Confidence APIs run `curl`/`python3` through Claude Code's Bash tool and never turn the sandbox off. If you use the Bash sandbox, Claude Code will ask before reaching a new domain; to avoid the prompts, add these to `sandbox.network.allowedDomains` in your settings:

- `auth.confidence.dev`, `konfidens.eu.auth0.com`, `onboarding.confidence.dev`, `iam.confidence.dev`, `flags.confidence.dev`
- `*.eu.confidence.dev` / `*.us.confidence.dev` (`iam`, `flags`, `events`, `resolver`, `metrics`, `connectors`)
- Cloud-provider hosts used by the warehouse setup skills you run, e.g. `*.googleapis.com` for BigQuery, `*.amazonaws.com` for Redshift and S3, plus your Snowflake, Databricks or Azure hosts

The warehouse setup skills also run cloud CLIs, whose saved credentials the sandbox hides by default (they then report that you aren't logged in). Following [Claude Code's guidance](https://code.claude.com/docs/en/sandbox-troubleshooting#a-command-says-you-arent-logged-in):

- **`aws`, `snow`, `databricks`:** add the credentials location (`~/.aws`, `~/.snowflake`, `~/.databrickscfg`) to `sandbox.filesystem.allowRead`. For AWS profiles that assume a role or use SSO, also add `~/.aws/cli/cache` (and `~/.aws/sso/cache`) to `sandbox.filesystem.allowWrite`.
- **`gcloud`, `bq`, `az`:** add the commands to `sandbox.excludedCommands` (for example `gcloud *` and `bq *`) so they run with your normal access. The skills run these as plain commands so the patterns match. Don't give `~/.config/gcloud` or `~/.azure` write access: a sandboxed command could leave code there that the CLI later runs outside the sandbox.

Login (`/confidence:onboard-confidence`) listens for the browser callback on `localhost:8084`, so on macOS it also needs `sandbox.network.allowLocalBinding: true` (default `false`). On Linux and WSL2 that setting has no effect, because each sandboxed command gets its own localhost; add `python3 *auth.py*` to `sandbox.excludedCommands` instead. Example:

```json
{
  "sandbox": {
    "network": {
      "allowLocalBinding": true,
      "allowedDomains": ["auth.confidence.dev", "konfidens.eu.auth0.com", "onboarding.confidence.dev", "iam.confidence.dev", "flags.confidence.dev", "*.eu.confidence.dev", "*.us.confidence.dev"]
    }
  }
}
```

## Development

```bash
git clone https://github.com/spotify/confidence-ai-plugins.git
claude --plugin-dir ./confidence-ai-plugins
```

In Cursor, open this repository folder itself as the workspace (not a parent folder); skills and commands load from `.cursor-plugin/plugin.json` and `.cursor/`.

Skills live in [`skills/`](./skills) and commands in [`commands/`](./commands). Each client's manifest is in `.claude-plugin/`, `.cursor-plugin/`, `.codex-plugin/`, or `gemini-extension.json`. To run the skill evals, see [`evals/README.md`](./evals/README.md).

## Support

Found a bug or have a feature request? [Open an issue](https://github.com/spotify/confidence-ai-plugins/issues). Changes are tracked in the [changelog](./CHANGELOG.md).

## License

[Apache License 2.0](./LICENSE)
