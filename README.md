# `arc-check-action` — 1-Line CI Verification for AI Agents

Add deterministic ARC Open Alignment Value checks, credential/boundary hygiene verification, and signed SHA-256 receipts to any GitHub repository in 6 lines.

```yaml
name: ARC Alignment Check
on: [pull_request, push]
jobs:
  arc-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: arc-open-governance/arc-check-action@v1
        with:
          agent-name: ${{ github.repository }}
          register: 'false' # set 'true' for live A2A Ed25519 proof-of-control registration
```

Outputs `standing`, `receipt-sha256`, `passed`, and `badge-path`, and writes a formatted table to `$GITHUB_STEP_SUMMARY`.
