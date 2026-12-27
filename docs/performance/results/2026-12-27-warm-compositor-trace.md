# Warm idle compositor study

Diagnostic four-second broad-category traces, executed on software headless
Chromium 156 at 1536×791 CSS / DPR 2.5. Both artifacts warmed with actual
pointer motion. The CDP category inventory was empty, so the first study used
the default broad trace, rather than the intended narrow explicit category
set. These are inclusive overlapping durations, not exclusive CPU time
or FPS measurements. The baseline trace may have briefly overlapped a
duplicate diagnostic startup that was cancelled; its results are descriptive
and consistent with the earlier independent paired study.

| Trace event | 6fa8f5d50a72 baseline (ms) | 68877a76aa19 one-publication (ms) |
|---|---:|---:|
| FunctionCall | 491 | 1190 |
| LayerTreeHost::DoUpdateLayers | 758 | 70 |
| SoftwareRenderer::DoDrawQuad | 1077 | 1067 |
| CanvasRenderingContext2D::FinalizeFrame | 176 | 154 |
| Main thread RunTask | 1892 | 1966 |

One-publication reduced browser layer-update work but much of it became
synchronous script drawing; software display composition remained similar.
The earlier actual-presentation study also showed lower warm idle FPS with
this change. Do not promote it as a performance fix.

A source-level churn probe and explicit trace categories are now available.
The probe hashes only visible conservative canvas sources after reading
revision counts. PNG loads force canvas completion, so it is diagnostic only,
not a performance benchmark. Before removing any conservative dirty signal,
verify every specific source's pixel mutations and visibility lifecycle.
