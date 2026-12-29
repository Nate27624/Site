"""Build only the isolated local test route in a new directory."""

import argparse, hashlib, json, shutil, subprocess, sys
from pathlib import Path

parser=argparse.ArgumentParser()
parser.add_argument("output",type=Path)
parser.add_argument("--plates",type=Path,default=Path("labs/world"))
parser.add_argument("--pond-assets",type=Path)
args=parser.parse_args()
root=args.output
root.mkdir(exist_ok=False)
out = root / "test"
out.mkdir()
src = Path("labs/world")
manifest = json.loads((args.plates / "world.json").read_text())
for flag,image,mask in [("exterior","exterior-atlas.png","city-hit.bin"),("telescope","scope-atlas.png","scope-hit.bin")]:
    if manifest.get(flag):
        for name,key in [(image,"sha256"),(mask,"hitSha256")]:
            raw=(args.plates/name).read_bytes()
            assert hashlib.sha256(raw).hexdigest()==manifest[flag][key]
            (out/name).write_bytes(raw)
if manifest.get("kitchenActors"):
    k=manifest["kitchenActors"]
    for name,meta in [("fridge-atlas.png",k["fridge"]),*[(f"pan-{i}.png",a) for i,a in enumerate(k["pans"])]]:
        raw=(args.plates/name).read_bytes()
        assert hashlib.sha256(raw).hexdigest()==meta["sha256"],name
        (out/name).write_bytes(raw)
if manifest.get("orrery"):
    for name,key in [("orrery-atlas.png","sha256"),("orrery-hit.bin","hitSha256")]:
        raw=(args.plates/name).read_bytes()
        assert hashlib.sha256(raw).hexdigest()==manifest["orrery"][key]
        (out/name).write_bytes(raw)
if manifest.get("clock"):
    raw=(args.plates/"clock-face.png").read_bytes()
    assert hashlib.sha256(raw).hexdigest()==manifest["clock"]["faceSha256"]
    (out/"clock-face.png").write_bytes(raw)
if manifest.get("stools"):
    assert len(manifest["stools"])==3
    for s in manifest["stools"]:
        name="stool-"+str(s["i"])+".png";raw=(args.plates/name).read_bytes()
        assert hashlib.sha256(raw).hexdigest()==s["sha256"]
        (out/name).write_bytes(raw)
if manifest.get("desk"):
    for name,meta in manifest["deskAssets"].items():
        raw=(args.plates/name).read_bytes()
        assert hashlib.sha256(raw).hexdigest()==meta["sha256"]
        (out/name).write_bytes(raw)
if manifest.get("shelves"):
    assert set(manifest["shelfAssets"])=={"source","atlas"}
    for key,meta in manifest["shelfAssets"].items():
        name=f"shelf-{key}.png";raw=(args.plates/name).read_bytes()
        assert hashlib.sha256(raw).hexdigest()==meta["sha256"]
        (out/name).write_bytes(raw)
if manifest.get("journal"):
    raw=(args.plates/"journal-atlas.png").read_bytes();meta=manifest["journalAtlas"]
    assert hashlib.sha256(raw).hexdigest()==meta["sha256"] and meta["poses"]==63
    (out/"journal-atlas.png").write_bytes(raw)
if manifest.get("printer"):
    raw=(args.plates/"printer-hit.bin").read_bytes();meta=manifest["printerMask"]
    assert hashlib.sha256(raw).hexdigest()==meta["sha256"] and len(raw)==meta["size"][0]*meta["size"][1]
    (out/"printer-hit.bin").write_bytes(raw)
if manifest.get("mugs"):
    raw=(args.plates/"coffee-table.png").read_bytes()
    assert hashlib.sha256(raw).hexdigest()==manifest["tableSprite"]["sha256"]
    (out/"coffee-table.png").write_bytes(raw)
    for side,meta in manifest["mugs"].items():
        for n in ("cup","table-clean"):
            name=f"{n}-{side}.png";raw=(args.plates/name).read_bytes()
            assert hashlib.sha256(raw).hexdigest()==meta[n]["sha256"]
            (out/name).write_bytes(raw)
if manifest.get("mailbox"):
    assert set(manifest["mailMasks"])=={"mailbox","mail-door","mail-post","mail-garden"}
    for name,meta in manifest["mailMasks"].items():
        raw=(args.plates/(name+"-hit.bin")).read_bytes()
        assert hashlib.sha256(raw).hexdigest()==meta["sha256"] and len(raw)==meta["size"][0]*meta["size"][1]
        (out/(name+"-hit.bin")).write_bytes(raw)
        if name in ("mailbox","mail-door"):
            raw=(args.plates/(name+".png")).read_bytes()
            assert hashlib.sha256(raw).hexdigest()==meta["spriteSha256"]
            (out/(name+".png")).write_bytes(raw)
if manifest.get("media"):
    expected={"media-console","mountain-screen"}
    if manifest.get("loungeSeats"):
        expected.update({"sofa","lounge-beanbag","coffee-table","lounge-books","lounge-wii-console"})
        raw=(args.plates/"beanbag.png").read_bytes()
        assert hashlib.sha256(raw).hexdigest()==manifest["beanbagSprite"]["sha256"]
        (out/"beanbag.png").write_bytes(raw)
    if manifest.get("gardenSeat"):expected.add("reading-chair")
    if manifest.get("stools"):expected.update("stool-"+str(s["i"]) for s in manifest["stools"])
    assert set(manifest["mediaMasks"])==expected
    for name,meta in manifest["mediaMasks"].items():
        raw=(args.plates/(name+"-hit.bin")).read_bytes()
        assert hashlib.sha256(raw).hexdigest()==meta["sha256"],name
        assert len(raw)==meta["size"][0]*meta["size"][1]
        (out/(name+"-hit.bin")).write_bytes(raw)
if manifest.get("cat"):
    raw=(args.plates/"cat.png").read_bytes()
    assert hashlib.sha256(raw).hexdigest()==manifest["catSprite"]["sha256"]
    (out/"cat.png").write_bytes(raw)
    mask=(args.plates/"cat-hit.bin").read_bytes()
    assert hashlib.sha256(mask).hexdigest()==manifest["catSprite"]["hitSha256"]
    assert len(mask)==manifest["catSprite"]["size"][0]*manifest["catSprite"]["size"][1]
    (out/"cat-hit.bin").write_bytes(mask)
    shutil.copy2(src/"player-seated.webp",out/"player-seated.webp")
if manifest.get("animals"):
    assert set(manifest["animalSprites"])=={"frog-perched","frog-rock","turtle-bank","turtle-posed"}
    for name,meta in manifest["animalSprites"].items():
        raw=(args.plates/(name+".png")).read_bytes()
        assert hashlib.sha256(raw).hexdigest()==meta["sha256"],name
        (out/(name+".png")).write_bytes(raw)
if manifest.get("pond"):
    if args.pond_assets is None:raise ValueError("Missing verified pond assets")
    source=args.pond_assets
    meta=json.loads((source/"pond.json").read_text())
    target=out/"pond"
    target.mkdir()
    expected={name+".png":data["sha256"] for name,data in meta["images"].items()}
    expected["water-hit.bin"]=meta["mask"]["sha256"]
    assert set(expected)=={"orange.png","blue.png","lilies.png","water-hit.bin"}
    for name,digest in expected.items():
        assert hashlib.sha256((source/name).read_bytes()).hexdigest()==digest,name
        shutil.copy2(source/name,target/name)
    shutil.copy2(source/"pond.json",target/"pond.json")
for name in [
    "index.html",
    "world.json",
    "player-headings.webp",
    *[l[0] + ".webp" for l in manifest["layers"]],
]:
    shutil.copy2((src if name in {"index.html","player-headings.webp"} else args.plates) / name, out / name)
if manifest.get("ui"):
    for name in ["game-icons/krillion.png","game-icons/worldle.png","game-icons/globle.svg","game-icons/mario-heardle.svg","fonts/dynapuff-latin.woff2"]:
        path=Path("assets")/name
        (root/path).parent.mkdir(parents=True,exist_ok=True)
        shutil.copy2(path,root/path)
for file in [
    "sky.webp",
    "blossom-branches.png",
    "blossom-motion.json",
    "prepared-waterfall/waterfall-veil.png",
    "prepared-waterfall/waterfall-streaks.png",
]:
    path = Path("assets/layered") / file
    (root / path).parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(path, root / path)
subprocess.run(
    [
        "node_modules/.bin/esbuild",
        str(src / "world.js"),
        "--bundle",
        "--format=esm",
        "--outfile=" + str(out / "world.js"),
    ],
    check=True,
)
