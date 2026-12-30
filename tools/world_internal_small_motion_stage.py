"""Exact internal 6c3 stage + authoritative native rocket/dog capture.
Source-only build and provenance; no runtime publication or release approval.
"""
import argparse,copy,hashlib,importlib.util,json,shutil,subprocess,sys,zipfile
from pathlib import Path,PurePosixPath
from world_noon_stage import manifest_bytes,verify_stage,parse_manifest
from world_profile_stamp import stamp_world_profile
SHA=lambda b:hashlib.sha256(b).hexdigest()
BLOB=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
BASE='6c3b41253699bfd8802feeef57de0101d78c82f8'
BASE_TREE='b35f6241b33ce496f7897efdbabc2d68992130de'
ARCHIVE='c65f9828dfa2ab8157e33320623abf9edb18414b2f45894b61b4767314482560'
MANIFEST='a9d840a8f3c0fb46f7dcc72515963fbe6731ffefc0362e4701f631f27cef6b0b'
BUILD='1190058f0a3e774e6a4dc86162a37bdabd18509e13ec2215f2007f26d077bc1f'
ASSET='3f978a6185525e48eeb865fdcb8b06118a6509d3c1d33450ad289cffae7c8436'
MAP='156c0f45143c70b453c8bd4e612b79a8ff0c069d05311783b13a0439c4d0f98f'
NATIVE='465a3e0416a4e32a55339a77a1b290f27d6ffcc1'
CAP='dc071140a145fd9915a6bea687235f83e37d77ec898bf3f10b09da22693a1212'
PROOF_BASE='1cb4314be7f091ad658960cc588767c8eee1dae012fd5746e4f351ef96a7f7f4'
CORRECTED='ebd964834b0031e8f446e99331803664a4006aa8'
CORRECTED_ARTIFACT=18285748568
CORRECTED_RESULT='00269443d74ef19ef780beee82de39f807755b6be06a0cea7ae334f32646a8e0'
PINS={
 'labs/world/world.js':'cdb17facfa5a3fd5f786e3a761fbf4ba0480cc99',
 'labs/world/depth-occlusion.js':'ed339b0929460f16fdc7dd2d2b7435d9dc855ad7',
 'labs/world/painter-slots.js':'e5547e617d4dbb8d65821251a834addc98c7b00f',
 'labs/world/native-small-motion.js':'a7d25fac54af356b78edb1af50bf2ec44935a6e2',
 'tests/world-native-small-motion.mjs':'897da9378c7cad6700bd32f0b1dabbcb9bfd4e82',
 'tests/world-dynamic-puppy-depth.mjs':'4084927cd566580c074b1d888e3111e834fde21b',
 'labs/world/lounge-cat.js':'f4d7601174ab370ad2692db66a851a102efad722',
 'tests/world-wii-motion.mjs':'cca5eb3d4523ba4f1fee9e99f17874e8274fe016',
 'labs/world/monitor-motion.js':'6b745545acf1a8636429b09fbbffcde1b630a7b1',
 'tests/world-monitor-motion.mjs':'553cde174f8569e2c9537d21b62fb4ae7e6808c7',
}
ASSET_PINS={
 'rocket/base-consolidated-0.webp':'9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3',
 'puppy/table-consolidated-2.webp':'7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425',
 'puppy/puppy.png':'87ee8ed0fa3f0753d6af3704817334091fd7fb850db7cd17ff23fcd0e3e2eab6',
 'puppy/puppy-alpha.bin':'454bf73c5c2edc20e38481e2e9633ceedd70e7f2d7503d6f4d3bcfeea98a4f95'}
OLD_PLATES={'base-consolidated-0':'9553e83e2d4c1f35c4a345316633af4b4c095e4fab72365e7fea20770fb6c3b9','table-consolidated-2':'1cd5ba9180cad00d931b8d44ab3ef17503b5140338ea67957a6d983fd965af1c'}
TARGETS={'rocket-thruster','lab-puppy'}

def same_rest(original,new):
    clone=copy.deepcopy(new)
    assert set(clone)-set(original)=={'rocketMotion','puppyMotion'}
    for k in ['rocketMotion','puppyMotion']:clone.pop(k)
    assert set(clone['boxes'])-set(original['boxes'])==TARGETS
    for k in TARGETS:clone['boxes'].pop(k)
    for band in ['base','table']:
        slots=clone['painterBands'][band];found=[x for x in slots if x.get('effect')in TARGETS]
        assert len(found)==1;slot=found[0];i=slots.index(slot);assert slots[i-1]=={'plate':'base-consolidated-0' if band=='base'else'table-consolidated-2'};slots.remove(slot)
    assert len(clone['effectSources'])==len(original['effectSources'])+2
    assert {x['nativeSmallMotion']for x in clone['effectSources'][-2:]}==TARGETS
    clone['effectSources']=clone['effectSources'][:-2]
    for row in clone['captureMembers']:
        if row['order']in [54,160]:assert row['capture']=='live';row['capture']='base-1' if row['order']==54 else 'table-4'
    for group in clone['staticMerge']['groups']:
        if group['name']in OLD_PLATES:
            assert group['referenceSha256']==OLD_PLATES[group['name']]
            assert group.pop('nativeSmallMotion')in TARGETS
            group['sha256']=group.pop('referenceSha256')
    for name in OLD_PLATES:
        if name in original['alphaSupport']:clone['alphaSupport'][name]=copy.deepcopy(original['alphaSupport'][name])
        else:clone['alphaSupport'].pop(name,None)
    assert clone==original,'Unrelated map values changed'
    assert new['monitorMotion']is True
    # Existing native monitor support [907,301,177,66] does not overlap rocket.
    x,y,w,h=new['boxes']['rocket-thruster'];assert y+h<301 or y>367 or x+w<907 or x>1084

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('archive',type=Path);p.add_argument('capture',type=Path);p.add_argument('out',type=Path);p.add_argument('--local-source-check-only',action='store_true');a=p.parse_args()
    assert SHA(a.archive.read_bytes())==ARCHIVE and SHA(a.capture.read_bytes())==CAP and not a.out.exists()
    for name,h in PINS.items():assert BLOB(Path(name).read_bytes())==h,name
    if not a.local_source_check_only:
        git=lambda *x:subprocess.check_output(['git',*x],text=True).strip()
        assert git('rev-parse','HEAD^')==BASE and git('rev-parse',BASE+'^{tree}')==BASE_TREE
        source=git('rev-parse','HEAD')
    else:source=None
    a.out.mkdir(parents=True);original=a.out/'baseline';candidate=a.out/'candidate';off=a.out/'off';capture=a.out/'capture';capture.mkdir()
    with zipfile.ZipFile(a.archive)as z:
        prov=json.loads(z.read('provenance.json'));assert prov['candidateSource']==BASE and prov['candidateManifest']==MANIFEST and prov['candidateBuild']==BUILD and prov['assetSet']==ASSET
        raw=z.read('candidate/stage.sha256');assert SHA(raw)==MANIFEST;rows=parse_manifest(raw);assert len(rows)==83
        assert {n.removeprefix('candidate/')for n in z.namelist()if n.startswith('candidate/stage/')and not n.endswith('/')}==rows.keys()
        for n,h in rows.items():
            data=z.read('candidate/'+n);assert SHA(data)==h,n;path=original/PurePosixPath(n);path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)
        (original/'stage.sha256').write_bytes(raw)
    assert verify_stage(original,MANIFEST)==rows
    with zipfile.ZipFile(a.capture)as z:
        assert len(z.namelist())==len(set(z.namelist()));assert all(x['pass']is True for x in json.loads(z.read('strict-result.json')).values())
        for n,h in ASSET_PINS.items():
            data=z.read(n);assert SHA(data)==h,n;path=capture/PurePosixPath(n);path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)
        for name in ('rocket','puppy'):
            data=z.read(name+'/capture-proof.json');(capture/name/'capture-proof.json').write_bytes(data)
    spec=importlib.util.spec_from_file_location('small_motion_asset_assembler',Path(__file__).with_name('assemble-small-motion-assets.py'));assembler=importlib.util.module_from_spec(spec);spec.loader.exec_module(assembler)
    shutil.copytree(original/'stage',candidate/'stage');shutil.copytree(original/'stage',off/'stage')
    stage=candidate/'stage';path=stage/'test/world.json';assert SHA(path.read_bytes())==MAP;m=json.loads(path.read_text());before=copy.deepcopy(m)
    assert all(SHA((stage/'test'/f'{n}.webp').read_bytes())==h for n,h in OLD_PLATES.items())
    for name in ('rocket','puppy'):
        proof=json.loads((capture/name/'capture-proof.json').read_text());assert proof['pass']and proof['source']==NATIVE and proof['frozenStage']==PROOF_BASE and proof['nativeBuild']['revision']=='66848c480d9c' and proof['nativeBuild']['main_sha256']=='0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d'
        target=proof['targets'][name];assert target['laterNonzero']==0 and not target.get('foreground')
        assembler.apply_target(stage,capture/name,m,name,target)
    same_rest(before,m);path.write_text(json.dumps(m,separators=(',',':'))+'\n')
    bundle=a.out/'trial.js';subprocess.run(['node','node_modules/esbuild/bin/esbuild','labs/world/world.js','--bundle','--format=esm','--outfile='+str(bundle.resolve())],check=True)
    report={'source':source,'localSourceOnly':a.local_source_check_only,'parent':BASE,'parentManifest':MANIFEST,'parentAssetSet':ASSET,'captureArtifact':18284516720,'captureArchive':CAP,'correctedSource':CORRECTED,'correctedArtifact':CORRECTED_ARTIFACT,'correctedArtifactSha256':CORRECTED_RESULT,'sourceNativeOraclePassed':True,'combinedRuntimeQualified':False,'physicalDeviceVerified':False,'releaseGatePass':False,'stages':{}}
    for label,root in [('off',off),('candidate',candidate)]:
        st=root/'stage';shutil.copy2(bundle,st/'test/world.js');js,assets=stamp_world_profile(st);assert js==SHA(bundle.read_bytes())
        raw=manifest_bytes(root);(root/'stage.sha256').write_bytes(raw);current=verify_stage(root,SHA(raw));changed={n for n,h in rows.items()if current.get(n)!=h};added=set(current)-set(rows)
        expected={'stage/test/index.html','stage/test/world.js'}
        if label=='candidate':expected|={'stage/test/world.json','stage/test/base-consolidated-0.webp','stage/test/table-consolidated-2.webp'}
        assert changed==expected and added==({'stage/test/puppy.png','stage/test/puppy-alpha.bin'}if label=='candidate'else set()), (label,changed,added)
        if label=='off':assert assets==ASSET
        else:assert assets!=ASSET
        report['stages'][label]={'manifest':SHA(raw),'bundle':js,'assets':assets,'map':SHA((st/'test/world.json').read_bytes()),'changed':sorted(changed),'added':sorted(added)}
    (a.out/'provenance.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
if __name__=='__main__':main()
