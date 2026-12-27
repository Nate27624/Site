# Kitchen visitor versus authoring data

Recovered exact staged runtime revision `2310ca06a736` after a cloud workspace restart. The same code and original artwork produce the same staged JS/CSS revision.

On the original build, the native rebake of the 128 kitchen sprites and 35 exact display PNGs returned byte-identical atlas, owner, metadata, display pack and relevant provenance. The source provenance alone changed. The staged viewer/editor lifecycle test passed: the normal visitor did not request or decode the owner raster or crop the unused authoring room; editor entry loaded the archive exactly once, preserved room/render/hit behavior, and returning to visitor mode restored the shared renderer without errors.

No new binary artwork is included. The interrupted paired startup experiment has no recoverable results, so we have not established a speedup. This separate branch is an experimental simplification, not a live deployment or a passed performance acceptance.
