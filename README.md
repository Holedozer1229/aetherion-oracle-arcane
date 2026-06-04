# Welcome to your Lovable project

TODO: Document your project here

## End-to-end testing

Smoke tests live in `e2e/` and run against a running dev server (default `http://localhost:8080`).

```bash
bun run dev              # in one terminal
bunx playwright install  # one-time, requires system libs (libglib, nss, gtk, etc.)
bunx playwright test     # in another terminal
```

Override the target with `PLAYWRIGHT_BASE_URL=https://aetherion-oracle.com bunx playwright test`.

The Lovable sandbox cannot launch Chromium (missing system libraries), so run the
suite locally or in CI (the GitHub Actions ubuntu-latest runner works out of the box).
