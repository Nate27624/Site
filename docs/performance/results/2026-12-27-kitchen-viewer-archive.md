# Kitchen visitor versus authoring data

Recovered exact staged runtime revision `2310ca06a736` after a cloud workspace restart. The same code and original artwork produce the same staged JS/CSS revision.

On the original build, the native rebake of the 128 kitchen sprites and 35 exact display PNGs returned byte-identical atlas, owner, metadata, display pack and relevant provenance. The source provenance alone changed. The staged viewer/editor lifecycle test passed: the normal visitor did not request or decode the owner raster or crop the unused authoring room; editor entry loaded the archive exactly once, preserved room/render/hit behavior, and returning to visitor mode restored the shared renderer without errors.

No new binary artwork is included. The interrupted paired startup experiment has no recoverable results, so we have not established a speedup. This separate branch is an experimental simplification, not a live deployment or a passed performance acceptance.

## Two matched cold/warm startup diagnostic pairs

After recovery, two alternating cold/warm pairs per exact artifact on Chromium 156 at 1536×791 DPR2.5, local network, shared-renderer route. This is a startup-only diagnostic, not the full presentation gate. Visitor/archive lifecycle passed again.

| Build | Pair | Cache | Kitchen rig ms | Kitchen ready ms | All ready ms | Probe delay ms | Worst startup callback gap ms | Transfer bytes |
|---|---:|---|---:|---:|---:|---:|---:|---:|
| baseline | 1 | cold | 537.30 | 639.90 | 872.90 | 48.70 | 116.70 | 6787925.00 |
| baseline | 1 | warm | 355.00 | 447.40 | 717.50 | 8.60 | 83.40 | 0.00 |
| baseline | 2 | cold | 570.70 | 627.00 | 858.10 | 52.60 | 116.60 | 6787925.00 |
| baseline | 2 | warm | 284.50 | 331.30 | 691.70 | 12.20 | 83.30 | 0.00 |
| viewer | 1 | cold | 516.70 | 568.90 | 799.00 | 49.80 | 166.70 | 6755717.00 |
| viewer | 1 | warm | 299.60 | 345.90 | 732.80 | 11.00 | 100.00 | 0.00 |
| viewer | 2 | cold | 440.60 | 527.60 | 760.70 | 50.40 | 83.40 | 6755717.00 |
| viewer | 2 | warm | 298.80 | 353.70 | 825.40 | 8.70 | 83.40 | 0.00 |

Median cold all-ready time 865.50 → 779.85 ms (about 10% faster), both pairs improved; normal visitor transferred 32,208 fewer bytes. Warm median kitchen-ready improved 389.35 → 349.80 ms, but warm all-ready regressed 704.60 → 779.10 ms, both pairs slower. Cold callback gaps mixed; warm worst gap 83.4 → 100 ms maximum. No promotion as a demonstrated overall startup win. Retain the simpler visitor/editor separation on its experimental branch, investigate the post-kitchen readiness cost and compare with a broader architecture improvement.
