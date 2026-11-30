# Public GitHub repository

The repository is public. On GitHub Free, branch protection, which enforces "no change reaches `main`
without a PR and green CI", is only available for public repositories; a public repository also gets
unlimited CI minutes. The alternative was a private repository on GitHub Pro (4 $/month).

## Consequences

Nothing secret may ever be committed: secrets live only in GitHub Environments, EAS and Fly.io, and
gitleaks scans every PR. Making the repository private later requires a paid plan to keep branch
protection.
