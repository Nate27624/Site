"""Partition authored painter bands into static intervals and live effect slots.

This is an offline authoring operation. Never bake a source into a static
plate if it will also be drawn as an animated effect by the game.
"""
from collections import Counter

BANDS = ("base", "pond", "house", "sofa", "table", "rails")
EFFECTS = {"layered-water-crest": "water-crest", "layered-cat-dreams": "cat-dreams"}


def partition(rows):
    """Rows contain id, band, numeric z and unique DOM order.

    Return the manifest painter order and capture tags by DOM order.
    Require both effect sources to exist; no partial/mixed artifact.
    """
    order = Counter(row["order"] for row in rows)
    if any(count != 1 for count in order.values()):
        raise ValueError("duplicate DOM order")
    counts = Counter(row["id"] for row in rows)
    if any(counts[name] != 1 for name in EFFECTS):
        raise ValueError("expected exactly one source for every live effect")
    if any(row["band"] not in BANDS for row in rows if row["id"] in EFFECTS):
        raise ValueError("effect outside supported painter bands")
    manifest, captures = {}, {}
    for band in BANDS:
        sequence, pending, n = [], [], 0
        def flush():
            nonlocal n
            if not pending:
                return
            name = f"{band}-{n}"
            n += 1
            for row in pending:
                captures[row["order"]] = name
            sequence.append({"plate": name})
            pending.clear()
        members = sorted((r for r in rows if r["band"] == band),
                         key=lambda r: (r["z"], r["order"]))
        for row in members:
            if row["id"] in EFFECTS:
                flush()
                sequence.append({"effect": EFFECTS[row["id"]]})
                captures[row["order"]] = "live"
            else:
                pending.append(row)
        flush()
        manifest[band] = sequence
    return manifest, captures
