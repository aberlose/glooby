#!/usr/bin/env bash
# Formats the file Claude just edited and lints it.
# Lint errors are sent back to Claude (exit code 2) so it fixes them immediately.
set -uo pipefail

project_dir="${CLAUDE_PROJECT_DIR:-$PWD}"
file=$(jq -r '.tool_input.file_path // empty')
if [ -z "$file" ] || [ ! -f "$file" ]; then
  exit 0
fi

# Only files inside the project are checked; scratch files elsewhere have no ESLint config.
case "$file" in
  "$project_dir"/*) ;;
  *) exit 0 ;;
esac

# Test fixtures contain violations on purpose.
case "$file" in
  */test/fixtures/*) exit 0 ;;
esac

cd "$project_dir" || exit 0

case "$file" in
  *.js | *.cjs | *.mjs | *.ts | *.tsx | *.json | *.md | *.yml | *.yaml)
    pnpm exec prettier --write --ignore-unknown --log-level warn "$file" >/dev/null 2>&1 || true
    ;;
esac

case "$file" in
  *.js | *.cjs | *.mjs | *.ts | *.tsx)
    output=$(pnpm exec eslint --no-warn-ignored "$file" 2>&1)
    status=$?
    # ESLint exits 1 for lint errors; 2 means a config problem or crash the agent cannot fix by editing.
    if [ "$status" -eq 1 ]; then
      printf 'ESLint errors in %s:\n%s\n' "$file" "$output" >&2
      exit 2
    fi
    ;;
esac

exit 0
