# Local setup

## Prerequisites (macOS)

1. Homebrew, then fnm (Node version manager that reads `.node-version`):

   ```bash
   brew install fnm
   echo 'eval "$(fnm env --use-on-cd --version-file-strategy=recursive)"' >> ~/.zshrc
   ```

2. In the repo: `fnm install` (installs the Node version from `.node-version`), then install pnpm with
   that Node: `npm install -g pnpm@12.23.0`. Node 26 no longer ships Corepack, so `corepack enable` does
   not apply.
3. GitHub CLI: `brew install gh` and `gh auth login`.

## Install

```bash
git clone https://github.com/aberlose/glooby.git
cd glooby
pnpm install
```

`pnpm install` refuses to run on the wrong Node version and installs the git hooks (Lefthook).

## Everyday commands

| Command           | What it does                |
| ----------------- | --------------------------- |
| `pnpm lint`       | ESLint on every package     |
| `pnpm typecheck`  | TypeScript on every package |
| `pnpm test`       | Tests on every package      |
| `pnpm deps:check` | Module-boundary rules       |
| `pnpm format`     | Prettier on the whole repo  |

## Run the API

```bash
pnpm --filter @glooby/api dev
```

- http://localhost:3000/health — liveness check
- http://localhost:3000/docs — API reference, generated from the routes

Configuration comes from environment variables (`PORT`, `LOG_LEVEL`,
`RATE_LIMIT_PER_MINUTE`), validated at startup by
`apps/api/src/platform/config.ts`; every variable has a default for local development.
Example: `PORT=3999 pnpm --filter @glooby/api dev`.

Later batches add the database and the mobile app to this guide.
