# Trunk-based development with promotion to production

There is a single long-lived branch, `main`. Every merge deploys to staging; production receives the same
artifact after the owner approves it. A `develop` branch was rejected: for a solo developer with small PRs
it adds synchronization work without adding safety, since the approval gate before production exists
either way.
