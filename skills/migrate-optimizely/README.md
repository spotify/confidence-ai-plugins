# Optimizely → Confidence

Run these as `/confidence:migrate-optimizely <command>`. PostHog, Eppo, and Statsig migrate **flags** then **code**. Optimizely also
migrates **access** (Phase 0) before those. Agent contract:
[`SKILL.md`](./SKILL.md)
(including **Adjust Access / Flags / Code: Steps**) and IAM mapping in
[`access.md`](./access.md).

## Phase 0 — Access (users, groups, roles, policies, clients)

Writes a plan first. Nothing is invited or created in Confidence until
you tick consent and run execute.

| Command | What it does | Writes to Confidence? |
|---------|--------------|------------------------|
| `plan access` / `-plan-access` *(also bare `/migrate-optimizely`)* | Map Optimizely collaborators and teams to Confidence invites, groups, intended shares, and Flag-client **candidates** (Step 4). File: `.claude/plans/optimizely-access-migration-<date>.md`. When the plan is complete, the agent **must ask** what next (adjust / tick consent / execute / done) — there is no automatic path into adjust. If SDK keys arrive later, re-run `plan access` | No |
| `adjust access` / `-adjust-access` | Fine-edit that plan in chat: **users**, **groups**, **roles**, **policies**, **clients** (e.g. “skip all `@example.com`”, “Checkout should be Editor”). You do not have to hand-edit the markdown. Also offered from the plan-access exit ask | No |
| `execute access` / `-execute-access` | After you tick `[x] Invite` / `[x] Create`: create groups + Reader policies, send invites, create ticked Flag clients, then provision each person as they accept (group, policy, client, flag shares) | **Yes** (IAM) |

**What `adjust access` can change**

| Kind | Examples |
|------|----------|
| Users | Invite or skip (one email, a team, a domain, or all); move between groups; add an email you provide |
| Groups | Create or skip; rename; merge/split; change members |
| Roles | Viewer / Editor / Owner shares per group or user; override default mapping (e.g. Publisher → Viewer) |
| Policies | Group policy roles (default Reader); yes/no on tightening `default-policy` |
| Clients | Create or skip; names; split/merge; which groups see which clients |

**What it will not do:** invent people or Flag clients; flatten teams into per-user shares; map Project Owner to workspace Admin; put Flags Editor/Reader on a **workspace policy**; change `admin-policy` except to add known Administrators; invite or create resources during plan/adjust; delete a live group/user because a row is now Skip.

Silence is not consent. Tick every user and group (and listed Flag clients) before execute. Invites last 7 days. Flag clients need environment SDK keys — if the export has none, that step is skipped until keys exist.

## Phase 1 — Flags

Same plan → exit ask → optional adjust → execute pattern as access.
Running experiments and partial-% rollouts stay out by default (different bucketing).

| Command | What it does | Writes to Confidence? |
|---------|--------------|------------------------|
| `plan flags` / `-plan-flags` | Scan Optimizely flags and write `.claude/plans/optimizely-flag-migration-<date>.md`. Lists flags with **no Optimizely rules** as **auto everyone catch-all**. **Must** run a **Rules operator audit**: on **exists** / **substring**, **tell the user** and auto-map **exists → IS NOT NULL**, **substring → starts with / ends with**. **regex** and mid-string contains stay **BLOCKED**. When complete, the agent **must ask** what next (adjust / tick / execute / done) | No |
| `adjust flags` / `-adjust-flags` | Fine-edit that plan: **scope**, **Migrate/Skip ticks**, **client**, **bucketing**, **schema**, **rules**. Also offered from the plan-flags exit ask | No |
| `execute flags` / `-execute-flags` | **(1) create flag shells** → **(2) suggest rules import** → **(3) suggest resolve-verify ALL flags (segment match) — this validates Phase 1** → then `plan code`. Auto everyone catch-all if a flag still has zero enabled rules. Never call Phase 1 done after rules alone | **Yes** (flags) |

## Phase 2 — Code

| Command | What it does | Writes to Confidence / repo? |
|---------|--------------|------------------------------|
| `plan code` / `-plan-code` | Scan Optimizely SDK usage and write `.claude/plans/optimizely-code-migration-<date>.md`. When complete, the agent **must ask** what next (adjust / execute / done) | No |
| `adjust code` / `-adjust-code` | Fine-edit that plan: **style**, **resolve mode**, **transforms**, **files/flags**. Also offered from the plan-code exit ask | No |
| `execute code` / `-execute-code` | Transform code / open PRs from the plan (typically one PR per flag) | **Yes** (repo) |

See also the [migration guide](https://confidence.spotify.com/docs/migrations/migrate-from-optimizely) and the [test fixtures](./test-fixtures/README.md).
