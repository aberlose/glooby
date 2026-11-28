#!/usr/bin/env bash
# Formats the file Claude just edited and lints it.
# Lint errors are sent back to Claude (exit code 2) so it fixes them immediately.
set -uo pipefail

file=$(jq -r '.tool_input.file_path // empty')
if [ -z "$file" ] || [ ! -f "$file" ]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

case "$file" in
  *.js | *.cjs | *.mjs | *.ts | *.tsx | *.json | *.md | *.yml | *.yaml)
    pnpm exec prettier --write --ignore-unknown --log-level warn "$file" >/dev/null 2>&1 || true
    ;;
esac

case "$file" in
  *.js | *.cjs | *.mjs | *.ts | *.tsx)
    if ! output=$(pnpm exec eslint --no-warn-ignored "$file" 2>&1); then
      printf 'ESLint errors in %s:\n%s\n' "$file" "$output" >&2
      exit 2
    fi
    ;;
esac

exit 0
