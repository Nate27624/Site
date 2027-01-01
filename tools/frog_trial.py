"""Build an isolated entry from the pinned normal source, never a compiled splice."""
import argparse
import hashlib
from pathlib import Path
import subprocess

args = argparse.ArgumentParser()
args.add_argument("stage", type=Path)
args.add_argument("--software-test", action="store_true")
opt = args.parse_args()
root = Path("labs/world")
out = opt.stage / "test"
def pinned(name, expected):
    raw = (root / name).read_bytes()
    if hashlib.sha256(raw).hexdigest() != expected:
        raise ValueError("Unexpected source " + name)
    return raw.decode()

s = pinned("native-packed-sky-normal-entry.js",
           "897ef76cd0b3d9103b6d47a377fbc048ab8151878474bb22dcdbe0082fd2338a")
html = pinned("native-packed-sky-normal.html",
              "a3ce349310337270473167c7f1c937b2e419dbf4b33147052637b2d7ed7269cd")
observer = ""
if opt.software_test:
    # Dedicated correctness build, never selected via query string.
    observer = ",observe:(_,f)=>window.frogFrame=f"
    s = s.replace("failIfMajorPerformanceCaveat:true", "failIfMajorPerformanceCaveat:false")
    s = s[:s.index("  if(/(^|")] + s[s.index(" }}\n if(!why)"):]
    s = s.replace("physicalCandidate:true,correctnessOnly:false",
                  "physicalCandidate:false,correctnessOnly:true")
    s = s.replace("window.__NATIVE_READY=true",
                  "window.frogStats=()=>[runtime.snapshot(),backend.snapshot()];window.__NATIVE_READY=true")
    html = html.replace("Internal only.", "Software correctness only.")

changes = [
    ("includeTypedWii:true}),map),map)",
     "includeTypedWii:true}),map,{includeFrogSource:true"+observer+"}),map)"),
    ("length===53","length===56"), ("length===7","length===4"),
    ("length===54","length===56"), ("uploads!==55","uploads!==57"),
    ("53 selected","56 selected"), ("7 held","4 held"),
    ("privateProjectionBorrow:true","includeFrogSource:true,privateProjectionBorrow:true"),
    ("preflight:()=>identity()","includeFrogSource:true,preflight:()=>identity()"),
    ("private-normal-full53","isolated-frog-vector"),
    ("b83d149948a6a8bf8e3c676172063eb4d95ff070","150b7f1cb3d68cb29a4930c6e39d352bfb4b5d34"),
    ('from "./','from "./labs/world/'),
]
for old,new in changes:
    if old not in s:
        raise ValueError("Unexpected original entry structure " + old)
    s = s.replace(old,new)
html = html.replace("53-slot","56-slot").replace("native-packed-sky-normal-entry.js","frog.js")
html = html.replace("Supported:", "Frog vector trial, raster parity held. Supported:")
esbuild = "node_modules/.bin/esbuild"
if subprocess.check_output([esbuild,"--version"],text=True).strip() != "0.28.2":
    raise ValueError("Expected esbuild 0.28.2")
subprocess.run([esbuild,"--bundle","--format=esm","--target=es2022",f"--outfile={out}/frog.js"],
               input=s,text=True,check=True)
(out/"frog.html").write_text(html)
