# Personal Realm: what is actually built

This document is about the **unpublished G6 successor** (source `7828befd3f7a7a09ef71d52bc876b0c5a534ff2b`) and the existing deployed site. It does not select a new release, change production or assert a physical frame rate.

## Three things that are easy to confuse

| Thing | Source of truth | Purpose |
|---|---|---|
| Current homepage / native production | `main` at `a196220905a3ef50e2411236677afc623d960bd8`, `tools/runtime-files.json`, `tools/build_site.py`, `src/app/main.js` | Normal default Pages workflow. |
| Candidate game renderer | Exact commit above, `labs/world/native-packed-sky-regression-normal-entry.js`, `tools/stage_native_packed_sky_regression_normal.py` | One separate cross-platform, hardware-only candidate. Only optional URL flag is `profile=1`; not a full-world or physical performance qualification. |
| Already-public bytes | `pages/frozen-20270101-2142` at `947f00598eedf1cfc33cb8e3f32f1b75371b4bcc`, `PUBLIC.sha256` | Immutable inventory of 2,142 previously published files. This is a preservation snapshot, not source code for building the scene. |

Running `npm run build` today does **not** build the candidate. The default production allowlist has 329 paths and no `labs/world/` or `test/` paths. The standard Pages workflow is a full native root-site build, not the additive preview builder. Running it to move a candidate live is not equivalent to publishing that exact candidate; it can omit existing additive preview paths. Do not treat the frozen snapshot as the development source.

## Where to change things

The candidate esbuild graph contains **181 resolved source files** and **409 import edges**, none marked external or pointing to a third-party runtime package. 176 inputs contribute to the minified output; five resolved original helper modules are tree-shaken. 116 graph inputs are in `labs/world/`, 65 in `src/`. 1,195,281 bytes of source become one 649,524-byte JS bundle.

- **Entry / lifecycle:** `native-packed-sky-regression-normal-entry.js`, `native-world-runtime.js`, `native-private-responsive-view-adapter.js`. Start here when tracing loading, frame scheduling, input and viewport behavior.
- **Renderer / ownership:** `gpu-packed-backend.js`, `native-asset-registry.js`, `native-multi-region.js`, `native-shared-player-room.js`, `native-persistent-screen-batch.js`, `native-shared-actor-transaction.js`. These are active candidate modules, not just a playground. They share one renderer and player/simulation authority. Fix behavior in its actual owner rather than starting another animation loop.
- **Original authored behavior:** the normal graph imports actual shared modules from `src/rooms/`, `src/player/`, `src/ui/`, and `src/engine/`. Do not move or delete these just because older native code also uses them. Two diagnostic-named low-level shader helpers are actually in the normal graph; neither is a selectable correctness entry. Conversely, `*-actual-entry.js` fixtures are not normal graph inputs.
- **Artwork:** `labs/world/art/frozen-c75/full-world-manifest.json` pins 83 exact source/destination art files. `tools/world/materialize-frozen-art.py` makes the stage from committed source bytes. The 12 mailbox glyph PNGs plus their manifest are another explicit source set.
- **Generated outputs:** the stage has 100 paths: 83 canonical art copies, 13 mailbox glyph files, art provenance index, HTML, one JS bundle, one packed-sky sidecar. The latter is rebuilt from the committed sky WebP with libwebp/Python zlib, not copied from an old Actions artifact. The JS bundle is generated with esbuild 0.28.2 and stamped with its exact source commit/tree. Do not edit generated files.
- **Tests and experiments:** qualification scripts, actual browser entries, prior experiments and unused art are preserved. Non-membership in this graph means it is not in this build, **not** that it is safe to delete.

The file `release-architecture.lock.json` records the exact transitive paths, ordered import relationships, source and emitted sizes, every normal output SHA-256, the canonical asset source mapping, and the production allowlist. The audit workflow independently hashes the committed sources and rebuilt outputs, validates the native production graph and inventories the frozen publication. A stale unused declaration `PINS` in the normal stager names an absent JSON file; the actual build uses inline exact pins. This is a maintainability issue, not a missing runtime dependency.

## Reproduce the candidate without expiring artifacts

Fresh clone the repository, check out the **exact** candidate commit with its parent history, use Node 24 and the lockfile, Python 3, libwebp7 and zlib (current qualification uses Debian 13):

```sh
git checkout --detach 7828befd3f7a7a09ef71d52bc876b0c5a534ff2b
npm ci --ignore-scripts
python3 tools/stage_native_packed_sky_regression_normal.py . ../realm-normal-stage
python3 tools/stage_native_packed_sky_regression_normal.py . ../realm-normal-stage --verify-only
```

Use a fresh output directory; the stager requires exact source history and rejects changed source. No GitHub Actions artifact is a build input. npm and OS packages still have to be available; for archival toolchain reproducibility, pin the container image digest and record exact Node/Python/libwebp/zlib versions in a future build lock. The exact artifact-tested stage manifest SHA-256 is `5b8b1562b09a961c3d2087d4fec4668b89b40836c528b7838ebeeca83b6ae3c0`. The JS SHA-256 is `e3742dca62653a27c008a42dfa6e78c80f7ff0499dc05a8af2e33acb1525437a`.

For local testing, serve only `realm-normal-stage/stage` with a local HTTP server and visit `/test/native-packed-sky-regression-normal.html?profile=1`. Do not use a file URL or a software-GPU bypass. A hardware HOLD is expected on a rejected GPU; it is not a performance result. The prior hardware guard and additive dry-run are separate from this graph audit.

## A cleaner future structure, after qualification

1. Keep one reviewed release manifest specifying the source commit/tree, normal entry, exact build profile/toolchain, canonical art manifest, and public preservation manifest. No duplicated commit pins across multiple ad hoc entry/stage scripts.
2. Gradually separate the **active renderer**, **shared original domain behavior**, **canonical authoring art** and **diagnostics** into clearly named folders. Move only after checking both current graphs and every retained public route; never infer dead code from directory names. The existing graph lock makes this mechanical rather than subjective.
3. Have one release builder consume the approved manifest, produce the bundle and verified file inventory, and provide two explicit modes: local build and additive dry-run. Any actual Pages promotion remains a separately approved operation. It must preserve existing routes, use the exact tested bytes, and not rebuild an unrelated native root or restore expiring artifacts.
4. Keep native original source and frozen snapshots as evidence, not mutable release inputs. Long term the native root and the candidate should converge on the same renderer only after visual, behavioral, hardware and rollback gates. Until then, document both honestly.

This is a documentation and validation branch only. No source relocation, branch deletion, renderer changes, publication, or physical performance claim.
