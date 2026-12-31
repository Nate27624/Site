"""Checkout-only G2 + exact static-crop pair stage; diagnostic files NOT deployable."""
import argparse, hashlib, json, runpy, stat, subprocess, sys, tempfile
from pathlib import Path

BASE="tools/native-pixi-kitchen/stage-canonical-density.py"
BASE_BLOB="bbaa40bee42f6d801fbda1c4e99fc2f691e1f001"
BASE_MANIFEST="40e3e6d50122e115960a6eb6fd75003aa514288f871c3c3a35b62f3bc1489c68"
NORMAL="pixi-native-entry-cropped.js"
DIAG="pixi-native-entry-cropped-diagnostic.js"
CROP_TOOL="tools/native-pixi-kitchen/make_kitchen_crops.py"
CROP_ART="labs/world/art/native-kitchen-static-crops/"
PINS={
 "labs/world/pixi-native-entry-cropped.js":"b1b546db88af40ee47cea6f7e4f3df51ccf741b9",
 "labs/world/pixi-native-entry-cropped-diagnostic.js":"081b71c2284db0c7da73f48ea66702f65e3c7723",
 "labs/world/kitchen-static-crops.js":"32f8a203d71fd8b218445d45969a6957daa28568",
 CROP_TOOL:"46261693a2b4dbd814d00648c40285ebafd2585f",
 CROP_ART+"sky-kitchen-crop.png":"d1fdf5c0b4578108557aab7c415d5576aefedd05",
 CROP_ART+"base-consolidated-0-kitchen-crop.png":"638a092f05b3ef94803542f0688d9c9ccc0e1ce4",
 CROP_ART+"house-3-kitchen-crop.png":"b002d231667ed82254203b45211625771d00319d",
 CROP_ART+"sofa-0-kitchen-crop.png":"73df4ddc6942d3d512501aafe904bcf3c7e4a384",
 CROP_ART+"table-consolidated-2-kitchen-crop.png":"cde3de184cbddcc8b34afde787b22c341ebea8fe",
}
ADDED={
 "stage/test/pixi-native-entry-cropped.js":"47a13d3317760fae83cb283645c6924c6317c32c55679766c9daaa8e96d71ce9",
 "stage/test/pixi-native-cropped.html":"4cf259f10bb52113bd693592f36aac3e9998f4d24cd8b8aa09795c2573fca0a7",
 "stage/test/sky-kitchen-crop.png":"a4e00cd69a1e9cb37a4f4b3623731fbb878c17f8a9fd450f5165efb9df59d882",
 "stage/test/base-consolidated-0-kitchen-crop.png":"cc2f40680110309d7ac83d5a14bb3a80b0fc9cac52c3a3d3cf95ebfc1cc0bf22",
 "stage/test/house-3-kitchen-crop.png":"0578656a4f02584e8de7d4d4f84b160198413fd7f600c16f856a8991580f1a8d",
 "stage/test/sofa-0-kitchen-crop.png":"ac82c875ab0a2921f2709474405668f7ae5552417000e0f5df19ac1317faf5b7",
 "stage/test/table-consolidated-2-kitchen-crop.png":"b0cddf600536b651e0818236b89de6e3f9eb81191f6e7cfc6c5f6e21cc59a72b",
}
DIAGNOSTIC={
 "diagnostic/pixi-native-entry-cropped-diagnostic.js":"6556ecbc3b62de4814e054393c34ee465f95542aa27884c31b9077c188ae41df",
 "diagnostic/pixi-native-cropped-diagnostic.html":"5546a5a4f092cce8bb43fd9f3802e8ff2c14488ae7cee527aed7220076e302be",
}
STAGE_MANIFEST="f659aa66f787f5190a65278beba236a2f06e31d14e841e688d7cc5a532b3ac9c"
DIAG_MANIFEST="7eac9679d4e5f5f84186b74811194199e78c76d73e974ccfb770ce256a5fa199"

def sha(x):return hashlib.sha256(x).hexdigest()
def blob(x):return hashlib.sha1(b"blob "+str(len(x)).encode()+b"\0"+x).hexdigest()
def require(v,message):
    if not v:raise RuntimeError(message)

def read_inventory(folder,root):
    inv={};size=0;case=set()
    for p in folder.rglob("*"):
        n=p.relative_to(root).as_posix()
        require(not p.is_symlink(),"Linked staged path "+n)
        mode=p.lstat().st_mode
        if stat.S_ISDIR(mode):continue
        require(stat.S_ISREG(mode) and p.lstat().st_nlink==1,"Nonregular staged path "+n)
        require(n.casefold() not in case,"Case collision "+n);case.add(n.casefold())
        data=p.read_bytes();inv[n]=sha(data);size+=len(data)
    return inv,size

def normal_to_diagnostic(s):
    changes=[
      ('correctnessOnly=fixture&&qs.get("correctnessOnly")==="1"',
       'correctnessOnly=(fixture||(location.protocol==="http:"&&location.hostname==="127.0.0.1"&&qs.get("diagnosticInteraction")==="1"))&&qs.get("correctnessOnly")==="1"'),
      ('liveRawPreview=rawNative&&!fixture',
       'liveRawPreview=rawNative&&(!fixture||(location.protocol==="http:"&&location.hostname==="127.0.0.1"&&qs.get("diagnosticInteraction")==="1"&&qs.get("fixtureDensity")==="1"))'),
      (' const measurePreview=()=>previewLayout({',' if(fixture&&liveRawPreview)controls.hidden=true;\n const measurePreview=()=>previewLayout({'),
      (' if(liveRawPreview){\n  previewController=createPreviewResizeController',' if(liveRawPreview&&!fixture){\n  previewController=createPreviewResizeController'),
    ]
    d=s
    for a,b in changes:
        a,b=a.encode(),b.encode();require(d.count(a)==1,"Unexpected diagnostic source anchor");d=d.replace(a,b)
    return d

def build(repo,out):
    repo=repo.resolve();out=out.absolute()
    require(not out.exists() and not out.is_symlink() and out.parent.is_dir(),"New output directory required")
    require(blob((repo/BASE).read_bytes())==BASE_BLOB,"Existing G2 stage builder changed")
    base=runpy.run_path(str(repo/BASE));regular=base["regular"]
    for n,h in PINS.items():require(blob(regular(repo,n))==h,"Source pin drift "+n)
    normal=regular(repo,"labs/world/"+NORMAL);diag=regular(repo,"labs/world/"+DIAG)
    base["strict_source"](normal)
    require(normal_to_diagnostic(normal)==diag,"Diagnostic source not exact reviewed overlay")
    from PIL import __version__ as pillow
    require(pillow=="13.0.0","Unpinned Pillow")
    with tempfile.TemporaryDirectory(dir=out.parent) as temp:
        temp=Path(temp);root=temp/"result"
        # The reviewed canonical builder validates original G2 sources, art,
        # toolchain, bundle graph and all 24 output bytes independently.
        base["build"](repo,root,"stable")
        m=(root/"stage.sha256").read_bytes();require(sha(m)==BASE_MANIFEST,"G2 manifest drift")
        (root/"baseline-stage.sha256").write_bytes(m)
        old,size=read_inventory(root/"stage",root)
        require(len(old)==24 and size==5951263 and base["manifest_bytes"](old)==m,"G2 inventory drift")
        prev=(root/"provenance.json").read_bytes();(root/"baseline-provenance.json").write_bytes(prev)
        original=json.loads(prev);require(original["artifactInputs"] is False and original["variant"]=="stable" and original["manifest"]==BASE_MANIFEST,"Noncanonical input")
        test=root/"stage/test";diagnostic=root/"diagnostic";diagnostic.mkdir()
        # Build both variants using the identical esbuild flags and exact
        # graph from existing canonical entry, plus only new module and entry.
        b0=base["BUNDLES"][0]
        for entry,dest,expected in [(NORMAL,test/NORMAL,ADDED["stage/test/"+NORMAL]),(DIAG,diagnostic/DIAG,DIAGNOSTIC["diagnostic/"+DIAG])]:
            n="labs/world/"+entry
            b={**b0,"entry":n,"output":entry,"inputs":[x for x in b0["inputs"] if x!=b0["entry"]]+[n,"labs/world/kitchen-static-crops.js"]}
            meta=temp/(entry+".json")
            subprocess.run(base["command"](repo,b,dest,meta),cwd=repo,check=True)
            base["check_metafile"](meta.read_bytes(),b)
            require(sha(dest.read_bytes())==expected,"Compiled crop entry drift "+entry)
        source_html=(test/"pixi-native-density-stable.html").read_bytes()
        anchor=b"pixi-native-entry-density.js";require(source_html.count(anchor)==1,"Unexpected exact HTML anchor")
        base["write_verified"](test/"pixi-native-cropped.html",source_html.replace(anchor,NORMAL.encode()),ADDED["stage/test/pixi-native-cropped.html"])
        diag_html=source_html.replace(anchor,DIAG.encode())
        # Density fixture needs actual live CSS body geometry, not the legacy
        # 255x273 fixture-only styles. Preserve normal fixture CSS unchanged.
        a=b"if(q.get('fixture')==='1')document.body.classList.add('fixture');else if(q.get('backend')==='raw'){document.body.classList.add('raw-preview');document.documentElement.classList.add('raw-preview');}"
        b=b"const fixtureDensity=location.protocol==='http:'&&location.hostname==='127.0.0.1'&&q.get('fixture')==='1'&&q.get('backend')==='raw'&&q.get('diagnosticInteraction')==='1'&&q.get('fixtureDensity')==='1';if(q.get('fixture')==='1'&&!fixtureDensity)document.body.classList.add('fixture');else if(q.get('backend')==='raw'){document.body.classList.add('raw-preview');document.documentElement.classList.add('raw-preview');if(fixtureDensity)document.body.classList.add('fixture-density');}"
        require(diag_html.count(a)==1 and diag_html.count(b"</style>")==1,"Density fixture CSS anchor drift")
        diag_html=diag_html.replace(a,b).replace(b"</style>",b"body.fixture-density #target{display:none!important}</style>")
        base["write_verified"](diagnostic/"pixi-native-cropped-diagnostic.html",diag_html,DIAGNOSTIC["diagnostic/pixi-native-cropped-diagnostic.html"])
        # PNG codec/zlib encoders are not byte-identical across operating systems.
        # Copy canonical committed PNG bytes, then compare full decoded RGBA
        # against the original exact source crop; never re-encode in CI.
        for n in PINS:
            if n.startswith(CROP_ART):
                name=n.removeprefix(CROP_ART)
                base["write_verified"](test/name,regular(repo,n),ADDED["stage/test/"+name])
        subprocess.run([sys.executable,str(repo/CROP_TOOL),str(root/"stage"),str(test),"--verify-existing"],cwd=repo,check=True)
        actual,actual_bytes=read_inventory(root/"stage",root)
        require(not old.keys()&ADDED.keys() and actual==old|ADDED and actual_bytes==6293078,"Final 31 path crop inventory or G2 preservation failure")
        lines=base["manifest_bytes"](actual);require(sha(lines)==STAGE_MANIFEST,"Crop stage manifest drift")
        di,dib=read_inventory(diagnostic,root);require(di==DIAGNOSTIC,"Diagnostic inventory drift")
        dl=base["manifest_bytes"](di);require(sha(dl)==DIAG_MANIFEST,"Diagnostic manifest drift")
        (root/"stage.sha256").write_bytes(lines);(root/"diagnostic.sha256").write_bytes(dl)
        report={"scope":"checkout-only exact G2 static crop experiment; kitchen only",
          "source":original["source"],"baselineParent":"660fa9df5f9caf9aaa4b75aa182f1e359dff9fcb",
          "baselineManifest":BASE_MANIFEST,"baselinePaths":24,"baselineBytes":5951263,
          "baselineUnchanged":True,"stagePaths":len(actual),"stageBytes":actual_bytes,"stageManifest":STAGE_MANIFEST,
          "diagnosticPaths":len(di),"diagnosticBytes":dib,"diagnosticManifest":DIAG_MANIFEST,
          "diagnosticNeverDeploy":True,"artifactInputs":False,"sourceBlobs":PINS,
          "bundleOutputSHA":{NORMAL:ADDED["stage/test/"+NORMAL],DIAG:DIAGNOSTIC["diagnostic/"+DIAG]},
          "performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False}
        (root/"provenance.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
        require(not out.exists(),"Output appeared during build");root.rename(out);print(json.dumps(report),flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("repo",type=Path);p.add_argument("out",type=Path)
    a=p.parse_args();build(a.repo,a.out)
