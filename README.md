# PersonalRealm

A static, interactive pixel-art floating house: personal browser start page,
portfolio and small game-like environment.

**Live:** https://nate27624.github.io/Site/?view=full

## Start locally

Requires Python 3.12+ and Node.js 22+ (no npm runtime dependencies; static analysis and build compiler are dev-only).

```sh
npm run dev
```

Open http://localhost:8000/?view=full. The modern scene uses native ES modules.
The original diagnostic renderer is available at `?scene=legacy`.
The compact (Windows/phone) candidate uses losslessly prepared caches and
reviewed rendering policies; use `?view=full&perf=native` to compare the
same compact profile with its original runtime preparation path. Explicit
individual diagnostic options override the preset. The detail profile is
kept on its original policies.

## Build and verify

```sh
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
npm ci
npm run lint
npm run test:unit
npm run test:smoke
npm test
npm run build
```

Serve `dist/` to test the same allowlisted artifact published by GitHub Pages.
Do not serve the repository itself in production. The test runner can select
`--group legacy`, `--group interaction` or `--shard 1/4`.

Run `npm run profile -- --profile windows` or `npm run inventory` for a Chromium comparison fixture
(Windows profile selection, not testing on a physical Windows machine).

For a real-device check, open the tested build with `?view=full&measure=1`
in that device's browser. Startup is measured before the overlay appears;
run the 30-second idle/movement test and download its JSON report. It stays
on the device unless you choose to share it. Download also records a local
WebGL major-performance-caveat capability probe and renderer information
*after* the timed windows, when available; this is not a definitive test
of hardware compositing. Keep the tab visible and leave the mouse still
while the automated path runs.

To compare the original v249 stage and a candidate on the *same physical
device*, generate a local Windows-friendly A/B preview:

```sh
python tools/make_device_comparison.py --baseline /path/to/v249-stage --candidate dist --output PersonalRealm-AB-preview.zip
```

Extract it and run `Start-Preview.cmd` on Windows (Python 3 required), or
`python3 preview_server.py` on macOS/Linux. Both servers are local-only and
profiles use separate loopback origins. The supplied candidate is unchanged;
the reference adds only the opt-in diagnostic measurement loader. Do not
deploy either comparison wrapper. See the performance validation record.

## Architecture

- [Current source layout and migration status](docs/ARCHITECTURE.md)
- [Development and contribution workflow](docs/DEVELOPMENT.md)
- [Design and art direction](docs/DESIGN.md)
- [Asset inventory and provenance](docs/ASSETS.md)
- [Performance experiments and gates](docs/performance/OPTIMIZATION_PLAN.md)
- [First refactor and performance sprint results](docs/performance/SPRINT_RESULTS.md)
- [Current sprint evidence and decisions](docs/performance/SPRINT2_RESULTS.md)
- [Historical handoff](HANDOFF.md)

Keep all approved artwork, interactions, accessibility and depth registrations
intact when migrating code. See the architecture document for boundaries.
