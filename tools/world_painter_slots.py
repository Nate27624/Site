"""Partition authored painter bands into static intervals and live effect slots.

This is an offline authoring operation. Never bake a source into a static
plate if it will also be drawn as an animated effect by the game.
"""
from collections import Counter

BANDS = ("base", "pond", "house", "sofa", "table", "rails")
EFFECTS = {"layered-water-crest": "water-crest", "layered-cat-dreams": "cat-dreams"}


EXTERIOR_EFFECTS = {"layered-sky-city":"sky-city","layered-windmill":"windmill"}
TELESCOPE_EFFECTS = {"layered-brass-scope":"brass-scope"}
ORRERY_EFFECTS = {"layered-orrery":"orrery"}
CLOCK_EFFECTS = {"world-wall-clock":"wall-clock"}
KITCHEN_ACTOR_EFFECTS = {**{f"world-kitchen-pan-{i}": f"kitchen-pan-{i}" for i in range(4)}, "world-kitchen-fridge":"kitchen-fridge"}
STOOL_EFFECTS = {f"world-stool-{i}": f"stool-{i}" for i in range(3)}
DESK_EFFECTS = {"desk-chair-pose": "desk-chair-model"}
SHELF_EFFECTS = {"layered-observatory-library": "observatory-library", "layered-library-east": "library-east"}
JOURNAL_EFFECTS = {"layered-open-journal": "open-journal"}
MUG_EFFECTS = {"layered-coffee-table": "coffee-table"}
MAIL_EFFECTS = {"layered-mailbox": "mailbox", "layered-mail-door": "mail-door", "layered-mail-flag": "mail-flag", "layered-mail-letter": "mail-letter"}
SEAT_EFFECTS = {"layered-lounge-beanbag": "beanbag"}
PRINTER_EFFECTS = {"layered-lab-core": "printer"}
MEDIA_EFFECTS = {"layered-mountain-screen": "mountain-screen"}
CAT_EFFECTS = {"layered-napping-cat": "cat"}
ANIMAL_EFFECTS = {"layered-pond-frog": "frog", "layered-pond-frog-flight": "frog-flight", "layered-pond-turtle": "turtle"}
POND_EFFECTS = {"layered-pond-surface": "pond-surface", "layered-pond-flight": "pond-flight"}

def partition(rows, effects=EFFECTS):
    """Rows contain id, band, numeric z and unique DOM order.

    Return the manifest painter order and capture tags by DOM order.
    Require every requested effect source to exist; no partial/mixed artifact.
    """
    order = Counter(row["order"] for row in rows)
    if any(count != 1 for count in order.values()):
        raise ValueError("duplicate DOM order")
    counts = Counter(row["id"] for row in rows)
    if any(counts[name] != 1 for name in effects):
        raise ValueError("expected exactly one source for every live effect")
    if any(row["band"] not in BANDS for row in rows if row["id"] in effects):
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
            if row["id"] in effects:
                flush()
                sequence.append({"effect": effects[row["id"]]})
                captures[row["order"]] = "live"
            else:
                pending.append(row)
        flush()
        manifest[band] = sequence
    return manifest, captures
