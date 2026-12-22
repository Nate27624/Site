# PersonalRealm

A static, interactive pixel-art floating house: personal browser start page,
portfolio and small game-like environment.

**Live:** https://nate27624.github.io/Site/?view=full

## Start locally

Requires Python 3.12+ and Node.js 22+ (no npm runtime dependencies).

```sh
npm run dev
```

Open http://localhost:8000/?view=full. The modern scene uses native ES modules.
The original diagnostic renderer is available at `?scene=legacy`.

## Build and verify

```sh
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
npm run test:unit
npm run test:smoke
npm test
npm run build
```

Serve `dist/` to test the same allowlisted artifact published by GitHub Pages.
Do not serve the repository itself in production. The test runner can select
`--group legacy`, `--group interaction` or `--shard 1/4`.

Run `npm run profile -- --profile windows` for a Chromium comparison fixture
(Windows profile selection, not testing on a physical Windows machine).

## Architecture

- [Current source layout and migration status](docs/ARCHITECTURE.md)
- [Design and art direction](docs/DESIGN.md)
- [Asset inventory](docs/ASSETS.md)
- [Historical handoff](HANDOFF.md)

Keep all approved artwork, interactions, accessibility and depth registrations
intact when migrating code. See the architecture document for boundaries.
