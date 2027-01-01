#!/usr/bin/env python3
"""Read-only exact source/build/publication boundary; no deployment capability."""
from pathlib import Path
from collections import Counter
import argparse,hashlib,json,subprocess,stat,os,re,zlib,platform
def need(ok,msg):
    if not ok:raise ValueError(msg)
def sh(cwd,*a):return subprocess.check_output(a,cwd=cwd,text=True).strip()
def git(cwd,*a):return sh(cwd,"git",*a)
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def load(p):return json.loads(p.read_bytes())
def files(root):return sorted(p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file() and not p.is_symlink())
def safe(p):
    q=Path(p);need(not q.is_absolute() and q.as_posix()==p and ".." not in q.parts and "\\" not in p and p,"unsafe "+p)
    return q
def row(repo,p):
    f=repo/safe(p);need(f.is_file() and not f.is_symlink(),"missing/linked "+p)
    b=f.read_bytes();h=blob(b);need(git(repo,"rev-parse","HEAD:"+p)==h,"unsealed "+p)
    return {"path":p,"gitBlob":h,"sha256":sha(b),"bytes":len(b)}
def tree(repo):
    paths={}
    for s in subprocess.check_output(["git","ls-tree","-rz","HEAD"],cwd=repo).split(b"\0"):
        if not s:continue
        a,p=s.split(b"\t");mode,k,h=a.decode().split();name=p.decode();safe(name);need(name not in paths,"duplicate tree path "+name);paths[name]=(mode,h,k)
    return paths
def verify_head(repo,c,t=None):
    need(git(repo,"rev-parse","HEAD")==c,"wrong source commit")
    if t:need(git(repo,"rev-parse","HEAD^{tree}")==t,"wrong source tree")
    need(not git(repo,"status","--porcelain","--untracked-files=all"),"source checkout modified")
def same_graph(meta,entry,allow_external=False):
    inputs=meta["inputs"];outputs=list(meta["outputs"].values());need(len(outputs)==1,"normal bundle output count")
    out=outputs[0];need(out["entryPoint"]==entry and (allow_external or not out.get("imports")),"external/multiple output")
    seen=set();stack=[entry]
    while stack:
        path=stack.pop()
        if path in seen:continue
        seen.add(path);need(path in inputs,"missing import "+path)
        for x in inputs[path]["imports"]:
            if x.get("external"):
                need(allow_external,"external runtime import "+x["path"]);continue
            stack.append(x["path"])
    need(seen==set(inputs),"unreachable metafile input")
    return inputs,out
def graph_rows(repo,inputs,out,expected=None):
    result=[]
    for p,v in sorted(inputs.items()):
        r=row(repo,p);r["bundleBytes"]=out["inputs"].get(p,{}).get("bytesInOutput",0);r["imports"]=[{"path":i["path"],"kind":i["kind"],"original":i.get("original")}for i in v["imports"]]
        need(r["bytes"]==v["bytes"],"esbuild/source byte drift "+p)
        if expected is not None:
            e=expected[p];need(r["bytes"]==e["sourceBytes"] and r["bundleBytes"]==e["bundleBytes"] and r["imports"]==e["imports"],"exact graph drift "+p)
            r["role"]=e["role"]
        result.append(r)
    return result
def current_public(frozen,pins):
    verify_head(frozen,pins["commit"],pins["tree"])
    need(git(frozen,"rev-parse","HEAD:public")==pins["publicTree"],"public tree")
    manifest=(frozen/pins["manifest"]).read_bytes();need(sha(manifest)==pins["manifestSHA256"],"public manifest SHA")
    rows={}
    for line in manifest.decode().splitlines():
        h,p=line.split(maxsplit=1);need(p.startswith("public/") and re.fullmatch("[0-9a-f]{64}",h) is not None,"public row");rel=p[7:];safe(rel);need(rel not in rows,"duplicate public");rows[rel]=h
    paths=files(frozen/"public");need(set(paths)==set(rows) and len(rows)==pins["files"],"public files")
    need(not any(p==pins["candidateSubtreeAbsent"] or p.startswith(pins["candidateSubtreeAbsent"]+"/") for p in paths),"candidate unexpectedly in freeze")
    total=0
    for p,h in rows.items():
        f=frozen/"public"/p;b=f.read_bytes();need(sha(b)==h,"public content "+p);total+=len(b)
    need(total==pins["bytes"],"public bytes")
    tracked=tree(frozen);need(set(tracked)=={"PUBLIC.sha256","SNAPSHOT.md"}|{"public/"+p for p in rows} and all(v[0]=="100644" and v[2]=="blob" for v in tracked.values()),"public Git inventory")
    root=frozen/"public"
    return rows,total,load(root/"build-info.json") if (root/"build-info.json").is_file() else None
def read_production_graph(repo,stage,entry):
    info=load(stage/"build-info.json")
    # Same esbuild API options as the checked-in production builder, without writing.
    js=r"""import {build} from 'esbuild';import {readFile} from 'node:fs/promises';import path from 'node:path';import crypto from 'node:crypto';
const dir=process.argv[1],entry=process.argv[2],info=JSON.parse(await readFile(path.join(dir,'build-info.json'),'utf8'));
const b=await build({absWorkingDir:dir,entryPoints:[entry],outfile:path.join(dir,info.main),bundle:true,format:'esm',target:'es2022',platform:'browser',minify:true,legalComments:'eof',sourcemap:false,logLevel:'warning',metafile:true,write:false});
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
if(b.outputFiles.length!==1||hash(b.outputFiles[0].contents)!==hash(await readFile(path.join(dir,info.main))))throw Error('Production re-bundle drift');
process.stdout.write(JSON.stringify(b.metafile));"""
    return json.loads(sh(repo,"node","--input-type=module","-e",js,str(stage),entry)),info
def main():
    p=argparse.ArgumentParser()
    for n in ("expected","candidate","normal_stage","production","production_stage","frozen","out"):p.add_argument(n,type=Path)
    a=p.parse_args();a=argparse.Namespace(**{k:v.resolve() for k,v in vars(a).items()});cfg=load(a.expected);c=cfg["candidate"];prod=cfg["production"];froz=cfg["publishedSnapshot"]
    verify_head(a.candidate,c["commit"],c["tree"]);verify_head(a.production,prod["mainCommit"])
    stage=a.normal_stage/"stage";prov=load(a.normal_stage/"provenance.json");meta=load(a.normal_stage/"esbuild-meta.json")
    need(sha((a.normal_stage/"stage.sha256").read_bytes())==c["stageManifestSHA256"] and prov["bundleSHA256"]==c["bundleSHA256"],"independent historical package byte drift")
    need(prov["sourceCommit"]==c["commit"] and prov["sourceTree"]==c["tree"] and prov["artifactInputs"] is False and prov["releaseGatePass"] is False,"bad normal package claims")
    need(prov["normalHardwareOnly"] and prov["onlyEntryFlag"]==c["onlyQuery"] and not prov["physicalDeviceVerified"],"normal route guard")
    expected={x["path"]:x for x in cfg["normalStage"]}
    need(set(files(stage))==set(expected) and len(expected)==c["stagePaths"],"normal stage inventory")
    total=0
    for path,e in expected.items():
        b=(stage/path).read_bytes();need(sha(b)==e["sha256"] and len(b)==e["bytes"],"normal stage hash "+path);total+=len(b)
        if e["role"]=="canonical-art":
            source=row(a.candidate,e["source"]);need(source["sha256"]==e["sha256"] and source["gitBlob"]==e["gitBlob"],"canonical art source drift "+path)
    need(total==c["stageBytes"],"normal stage byte count")
    inputs,out=same_graph(meta,c["entry"]);eg={x["path"]:x for x in cfg["normalGraph"]}
    need(set(inputs)==set(eg) and len(inputs)==c["sourceGraphCount"] and len(out["inputs"])==c["bundleContributingInputs"] and out["bytes"]==c["bundleBytes"],"normal graph inventory")
    need(sum(len(v["imports"]) for v in inputs.values())==c["sourceImportEdges"] and sum(v["bytes"] for v in inputs.values())==c["sourceBytes"],"normal graph aggregate")
    ng=graph_rows(a.candidate,inputs,out,eg)
    need(set(prov["graphInputs"])==set(eg),"provenance graph input set")
    normal_build=[row(a.candidate,x) for x in cfg["buildInputFiles"]]
    normal_qualification=[row(a.candidate,x) for x in cfg["qualificationOnlyFiles"]]
    art_index=load(a.candidate/c["canonicalArtManifest"]);need(sha((a.candidate/c["canonicalArtManifest"]).read_bytes())==c["canonicalArtManifestSHA256"],"asset index")
    art_sources={x["source"] for x in art_index["files"]}
    stale=cfg["observedStaleConstant"];need(not (a.candidate/stale["value"]).exists() and (a.candidate/stale["file"]).read_text().count(stale["constant"])==1,"stale constant observation drift")
    glyph_root="labs/world/art/native-mailbox-glyphs";glyphs=load(a.candidate/glyph_root/"manifest.json")["glyphs"]
    glyph_sources={glyph_root+"/manifest.json"}|{glyph_root+"/"+k+".png" for k in glyphs}
    glyph_rows=[]
    for p in sorted(glyph_sources):
        gr=row(a.candidate,p);dest="test/mail-glyphs/"+Path(p).name;need(gr["sha256"]==expected[dest]["sha256"] and gr["bytes"]==expected[dest]["bytes"],"glyph source-stage drift "+p);gr["destination"]=dest;glyph_rows.append(gr)
    need(not set(cfg["qualificationOnlyFiles"])&set(eg),"qualification code in normal bundle")
    allow=load(a.production/prod["allowlist"]);need(sorted(allow)==prod["allowlistFiles"],"production allowlist drift")
    need(not any(x.startswith(("labs/world/","test/")) for x in allow),"normal candidate accidentally in default production")
    need(row(a.production,prod["workflow"])["gitBlob"]==prod["workflowBlob"] and row(a.production,prod["allowlist"])["gitBlob"]==prod["allowlistBlob"],"main workflow/allowlist drift")
    pm,info=read_production_graph(a.production,a.production_stage,prod["entry"]);pi,po=same_graph(pm,prod["entry"],allow_external=True);pg=graph_rows(a.production,pi,po)
    need(set(pi)<=set(allow),"production module outside allowlist")
    for x in pg:need(sha((a.production_stage/x["path"]).read_bytes())==x["sha256"],"production staged input drift "+x["path"])
    prod_paths=files(a.production_stage);prod_rows={p:sha((a.production_stage/p).read_bytes()) for p in prod_paths}
    public,public_bytes,public_info=current_public(a.frozen,froz)
    shared=set(prod_rows)&set(public);matching=sorted(p for p in shared if prod_rows[p]==public[p]);different=sorted(shared-set(matching));missing=sorted(set(prod_rows)-set(public));extras=sorted(set(public)-set(prod_rows))
    tracked=tree(a.candidate);pt=tree(a.production);normal_paths=set(eg);prod_graph=set(pi);allow_set=set(allow);normal_build_paths=set(cfg["buildInputFiles"])
    def category(p):
        if p in normal_paths:return "normal-and-production-module" if p in prod_graph else "normal-js-graph"
        if p in art_sources or p in glyph_sources:return "normal-art-source"
        if p in normal_build_paths:return "normal-build"
        if p in cfg["qualificationOnlyFiles"]:return "normal-qualification-only"
        if p in prod_graph:return "production-module-only"
        if p in allow_set:return "production-allowlisted-other"
        if p.startswith("src/"):return "other-source/reference-not-in-these-release-graphs"
        if p.startswith("labs/world/"):return "other-lab/experiment-or-fixture"
        if p.startswith(("tests/","tools/",".github/")):return "other-test/build/automation"
        if p.startswith("assets/"):return "other-asset/authoring"
        return "other-repository"
    classes=Counter(category(p) for p in tracked);samples={k:[p for p in sorted(tracked) if category(p)==k][:12] for k in classes}
    workflows=[]
    for p in sorted(pt):
        if p.startswith(".github/workflows/") and p.endswith((".yml",".yaml")):
            s=(a.production/p).read_text()
            if "actions/deploy-pages@" in s or "pages: write" in s:
                workflows.append({"path":p,"gitBlob":pt[p][1],"deployAction":"actions/deploy-pages@" in s,"writePages":"pages: write" in s,"triggerLines":[l.strip() for l in s.splitlines() if l.strip() in ("workflow_dispatch:","push:","pull_request:") or "branches:" in l]})
    result={"schema":"personal-realm-release-architecture-verified-v1","source":{"candidateCommit":c["commit"],"candidateTree":c["tree"],"mainCommit":prod["mainCommit"],"frozenCommit":froz["commit"]},"package":{"reproducedAllExpectedBytes":True,"stageManifestSHA256":c["stageManifestSHA256"],"stagePaths":len(expected),"stageBytes":total,"bundleBytes":out["bytes"],"graphInputs":len(ng),"bundleContributingInputs":len(out["inputs"]),"sourceImportEdges":sum(len(x["imports"])for x in ng),"graph":ng,"stageRows":cfg["normalStage"],"buildInputs":normal_build,"qualificationOnly":normal_qualification,"glyphSources":glyph_rows,"artifactInputs":False,"normalHardwareOnly":True,"physicalDeviceVerified":False,"releaseQualified":False},
      "production":{"sourceTree":git(a.production,"rev-parse","HEAD^{tree}"),"buildInfo":info,"moduleInputs":len(pg),"bundleBytes":po["bytes"],"externalOutputImports":po.get("imports",[]),"externalSourceImports":[{"from":p,**i} for p,v in pi.items() for i in v["imports"] if i.get("external")],"graph":pg,"allowlistCount":len(allow),"stagePaths":len(prod_rows),"stageBytes":sum((a.production_stage/p).stat().st_size for p in prod_rows),"deployWorkflows":workflows},
      "frozen":{"manifestSHA256":froz["manifestSHA256"],"paths":len(public),"bytes":public_bytes,"buildInfo":public_info,"prefixCounts":dict(Counter(p.split("/")[0] if "/" in p else "(root)" for p in public)),"normalG6Present":False},
      "boundary":{"productionComparedToFrozen":{"matching":len(matching),"different":len(different),"missing":len(missing),"frozenOnly":len(extras),"differentPaths":different,"missingPaths":missing,"frozenOnlyPrefixes":dict(Counter(p.split("/")[0] if "/" in p else "(root)" for p in extras))},"candidateTrackedFiles":len(tracked),"mainTrackedFiles":len(pt),"trackedNonregular":{p:list(v)for p,v in tracked.items() if v[0] not in ("100644","100755") or v[2]!="blob"},"trackedCaseCollisionCount":len(tracked)-len(set(p.casefold()for p in tracked)),"staleDeclaredPinsFile":cfg["observedStaleConstant"],"candidateFileClasses":dict(classes),"examples":samples,"classificationNote":"Non-membership is not proof a file is obsolete or safe to delete; reference authoring and experiments are preserved.","ordinaryMainBuildContainsCandidate":False,"deployment":False}}
    a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print(json.dumps({k:v for k,v in result.items() if k not in ("package","production")}|{"package":{k:v for k,v in result["package"].items() if k not in ("graph","stageRows","buildInputs","qualificationOnly")},"production":{k:v for k,v in result["production"].items() if k!="graph"}},sort_keys=True))
    verify_head(a.candidate,c["commit"],c["tree"]);verify_head(a.production,prod["mainCommit"]);verify_head(a.frozen,froz["commit"],froz["tree"])
if __name__=="__main__":main()
