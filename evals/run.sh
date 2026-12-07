#!/usr/bin/env bash
# Usage: evals/run.sh <anthropic|hendrix|local> <suite>...
#   anthropic  ANTHROPIC_API_KEY as-is, results uploaded to Braintrust
#   hendrix    Spotify's Hendrix gateway (HENDRIX_API_KEY), results uploaded
#   local      Hendrix, nothing uploaded
# Suites: migrations | all | multi-turn | <eval name>, e.g. migrate-optimizely
#   or multi-turn/onboard-confidence (evals/<name>.eval.ts).
set -euo pipefail
cd "$(dirname "$0")/.."

mode=$1; shift
files=()
for suite in "$@"; do
  case $suite in
    migrations) files+=(evals/migrate-*.eval.ts) ;;
    all)        files+=(evals/migrate-*.eval.ts evals/onboard-confidence.eval.ts) ;;
    multi-turn) files+=(evals/multi-turn/migrate-*.eval.ts evals/multi-turn/onboard-confidence.eval.ts) ;;
    *)          files+=("evals/$suite.eval.ts") ;;
  esac
done

flags=(--jsonl)
case $mode in
  anthropic) ;;
  hendrix|local)
    export EVAL_GATEWAY=hendrix
    export ANTHROPIC_BASE_URL=${HENDRIX_BASE_URL:-https://hendrix-genai.spotify.net/taskforce/glm-5-2}
    export ANTHROPIC_API_KEY=${HENDRIX_API_KEY:?HENDRIX_API_KEY is not set}
    if [ "$mode" = local ]; then flags+=(--no-send-logs)
    else export BRAINTRUST_API_URL=${BRAINTRUST_API_URL:-https://braintrust.spotifyinternal.com}; fi
    ;;
  *) echo "unknown mode: $mode" >&2; exit 2 ;;
esac

exec pnpm exec braintrust eval "${flags[@]}" "${files[@]}"
