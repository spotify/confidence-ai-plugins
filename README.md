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
