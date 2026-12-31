"""Source-only tests for the exact checkout density stage guards."""
import json,runpy,unittest
from pathlib import Path
HERE=Path(__file__).resolve().parent
REPO=HERE.parents[1]
S=runpy.run_path(str(HERE/"stage-canonical-density.py"))
MANIFEST=(REPO/S["ART_MANIFEST"]).read_bytes()
EXPECTED=S["expected_inventory"](MANIFEST)

class CanonicalStageTests(unittest.TestCase):
    def test_exact_subset(self):
        self.assertEqual(len(EXPECTED),24)
        self.assertEqual(S["sha"](S["manifest_bytes"](EXPECTED)),S["SUBSET_MANIFEST"])
        S["verify_inventory"](EXPECTED,EXPECTED)
    def test_stable_variant_explicit(self):
        stable=S["expected_inventory"](MANIFEST,"stable")
        self.assertEqual(len(stable),24)
        self.assertNotIn("stage/test/pixi-native-density.html",stable)
        self.assertEqual(stable["stage/test/pixi-native-density-stable.html"],S["STABLE_HTML_SHA"])
        self.assertEqual(S["sha"](S["manifest_bytes"](stable)),S["STABLE_SUBSET_MANIFEST"])
        S["verify_inventory"](stable,stable,"stable")
        with self.assertRaises(RuntimeError):S["verify_inventory"](stable,EXPECTED)
        with self.assertRaises(RuntimeError):S["expected_inventory"](MANIFEST,"unknown")
    def test_body_width_repin_is_explicit(self):
        self.assertEqual(S["RESIZE_BASE_SOURCE"],"d16867b2707beab913d83bbf9ff24cbac778bcfc")
        self.assertEqual(S["RESIZE_SOURCE_BLOBS"],{"labs/world/native-preview-layout.js":"21de74c383d859413cbeb054be1f095c84a0cbf9","labs/world/pixi-native-entry-density.js":"52a2b91c3b08e49c88dae5ca86302fd10f71647b"})
        self.assertEqual(S["SOURCE_BLOBS"]["labs/world/native-preview-layout.js"],S["RESIZE_SOURCE_BLOBS"]["labs/world/native-preview-layout.js"])
        self.assertEqual(S["BODY_WIDTH_BASE_SOURCE"],"151d0777af48900fdbd9da5598416b661f45cd40")
        self.assertEqual(S["BODY_WIDTH_SOURCE_BLOB"],"228e05ae583a2e62eccde7a8e293840665b23fd7")
        self.assertEqual(S["SOURCE_BLOBS"]["labs/world/pixi-native-entry-density.js"],S["BODY_WIDTH_SOURCE_BLOB"])
        self.assertEqual(EXPECTED["stage/test/pixi-native-entry-density.js"],"4a540fcee112aaf191e897f485324433bbef258833dc65420aeb91f929fc79d7")
        self.assertEqual(EXPECTED["stage/test/raw-native-kitchen-preview-backend.mjs"],"5657a0b7265b67399e44129668aa7d380f640b77b68567b66b52f1764e1e3c85")
        old=dict(EXPECTED);old["stage/test/pixi-native-entry-density.js"]="bcd050347a7f3817da897b6eea28c3e31419b5c420456c187742be7936274d4f"
        with self.assertRaises(RuntimeError):S["verify_inventory"](old,EXPECTED)
    def test_corrupt_asset_manifest(self):
        with self.assertRaisesRegex(RuntimeError,"art manifest changed"):
            S["expected_inventory"](MANIFEST+b" ")
    def test_changed_output_rejects(self):
        changed=dict(EXPECTED)
        changed["stage/test/pixi-native-entry-density.js"]="0"*64
        with self.assertRaisesRegex(RuntimeError,"byte/inventory mismatch"):
            S["verify_inventory"](changed,EXPECTED)
    def test_missing_asset_rejects(self):
        changed=dict(EXPECTED);changed.pop("stage/test/pan-0.png")
        with self.assertRaisesRegex(RuntimeError,"missing"):
            S["verify_inventory"](changed,EXPECTED)
    def test_extra_asset_rejects(self):
        changed=dict(EXPECTED);changed["stage/test/unused.js"]="0"*64
        with self.assertRaisesRegex(RuntimeError,"extra"):
            S["verify_inventory"](changed,EXPECTED)
    def test_wrong_reviewed_manifest_rejects(self):
        changed=dict(EXPECTED);changed["stage/test/pan-0.png"]="0"*64
        with self.assertRaisesRegex(RuntimeError,"fingerprint changed"):
            S["verify_inventory"](changed,changed)
    def test_source_blob_pin(self):
        b=b"source\n"
        S["source_pin"](b,S["blob"](b),"source.js")
        with self.assertRaisesRegex(RuntimeError,"Source pin drift"):
            S["source_pin"](b+b"x",S["blob"](b),"source.js")
    def test_normal_gate_checks(self):
        x=S["STRICT_SOURCE"].encode()
        S["strict_source"](x)
        for changed in (x+x,b"correctnessOnly=true",x+b";diagnosticInteraction=1"):
            with self.assertRaisesRegex(RuntimeError,"hardware gate changed"):
                S["strict_source"](changed)
    def test_graph_exact_and_unknown_input(self):
        bundle=S["BUNDLES"][0]
        inputs={p:{"bytes":1} for p in bundle["inputs"]}
        S["check_metafile"](json.dumps({"inputs":inputs}).encode(),bundle)
        for n in ("src/unreviewed.js","../outside.js"):
            changed={**inputs,n:{"bytes":1}}
            with self.assertRaises(RuntimeError):
                S["check_metafile"](json.dumps({"inputs":changed}).encode(),bundle)
    def test_graph_missing_input(self):
        bundle=S["BUNDLES"][1]
        changed={p:{"bytes":1} for p in bundle["inputs"][1:]}
        with self.assertRaisesRegex(RuntimeError,"Unexpected bundled input"):
            S["check_metafile"](json.dumps({"inputs":changed}).encode(),bundle)
    def test_path_rejection(self):
        for p in ("../a","/a","a/../b","a//b","a\\b","C:/a","a/","a\x00b"):
            with self.subTest(p=p),self.assertRaises(RuntimeError):S["safe"](p)
    def test_compile_commands(self):
        for b in S["BUNDLES"]:
            cmd=S["command"](Path("/repo"),b,Path("/out")/b["output"],Path("/meta"))
            self.assertEqual(cmd[:3],["node",str(Path("/repo")/"tools/native-pixi-kitchen/node_modules/esbuild/bin/esbuild"),b["entry"]])
            self.assertIn("--target=es2022",cmd)
            self.assertIn("--minify",cmd)
            self.assertEqual([x for x in cmd if x.startswith("--external:")],["--external:"+x for x in b["external"]])
            self.assertIn("--metafile="+str(Path("/meta")),cmd)
            self.assertFalse(any("artifact" in x or "http" in x for x in cmd))
if __name__=="__main__":unittest.main()
