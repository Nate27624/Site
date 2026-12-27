"""Regression controls for the hosted candidate review; no browser needed."""
import copy
import json
import tempfile
import unittest
from pathlib import Path
from review_candidate_evidence import review
from summarize_fixed_input_pairs import summarize

B='a'*12; BS='b'*64; C='c'*12; CS='d'*64
artifacts={'baseline':{'revision':B,'main_sha256':BS},'candidate':{'revision':C,'main_sha256':CS}}
host={'platform':'Windows-2025Server','browserChannel':'chrome'}
context={'artifacts':artifacts,'softwareGL':True,'viewport':[1536,791],'dpr':2.5,'host':host}
def fixture(root):
    perf=root/'perf';qual=root/'qual';perf.mkdir();qual.mkdir();(qual/'visual').mkdir()
    def write(path,obj):path.write_text(json.dumps(obj))
    write(perf/'pixels.json',{'artifacts':artifacts,'frames':40,'errors':[],'transfer':{'baseline':[123],'candidate':[123]},'fallbacks':{'baseline':1,'candidate':1},'unpackCalls':{'baseline':20,'candidate':15}})
    w=[{'round':r,'artifact':a,'phase':'moving','active':True,'errors':[],'drawsPerSecond':5,'inputP95Ms':40,'callbackP95Ms':30} for r in (1,2,3) for a in ('baseline','candidate')]
    write(perf/'workload.json',{**context,'modes':{'baseline':'scene-v2-sharp-gpu-composite-lab','candidate':'scene-v2-sharp-gpu-composite-lab'},'extraQueries':{'baseline':'canvas2d=scene','candidate':'canvas2d=scene'},'samples':w})
    f=[{'round':r,'artifact':a,'active':True,'errors':[],'scheduled':120,'coalescedSourceCount':120,'delivered':100,'drainWorldDraws':20,'coalescedSourceDelayP95Ms':80,'scheduledCallbackP95Ms':40,'inputDelayP95Ms':30,'sendDriftP95Ms':30,'startedAt':1000,'events':[{'timestamp':1000+i*50,'coalescedTimestamps':[]} for i in range(120)]} for r in (1,2) for a in ('baseline','candidate')]
    write(perf/'fixed-input.json',{**context,'scheduledHz':20,'scheduledSeconds':6,'samples':f})
    tests=[{'file':f'test-{i}','status':'pass','returncode':0} for i in range(73)]
    write(qual/'units.json',{'complete':True,'passed':73,'failed':[],'planned':[t['file'] for t in tests],'tests':tests})
    write(qual/'interactions.json',{'artifact':artifacts['candidate'],'errors':[],'steps':[{'stats':{'active':True},'visiblePlayer':True} for _ in range(17)]})
    (qual/'viewports.log').write_text('\n'.join(repr({'viewport':v,'dpr':d,'touch':t,'nativeRestored':True,'turtle':'posed'}) for v,d,t in [([1366,768],1,False),([1536,791],2.5,False),([1920,720],1,False),([390,844],3,True)]))
    write(qual/'nested.json',{'artifact':artifacts['candidate'],'samples':[{'lab':True,'errors':[],'state':{'revision':C,'scene':'active','stats':'webgl2'}},{'lab':False,'errors':[],'state':{'revision':C,'scene':'native-fallback','pondFeed':True}}]})
    retained={'state':'active','active':True,'errors':[]}
    fallback={'state':'native-fallback','active':False,'failure':'atlas limit','errors':[]}
    write(qual/'visual/results.json',{'artifacts':artifacts,'samples':[{'shape':name,'baseline':arm,'candidate':arm,'retainedPair':arm['active'],'mean':.1,'fractionAbove10':.001} for name,arm in [('windows',retained),('compact',retained),('detail',fallback)]]})
    return perf,qual

class ReviewTest(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.perf,self.qual=fixture(Path(self.temp.name))
    def tearDown(self):self.temp.cleanup()
    def run_review(self):return review(self.perf,self.qual,C,CS,B,BS)
    def mutate(self,path,fn):
        data=json.loads(path.read_text());fn(data);path.write_text(json.dumps(data))
    def held(self,gate):
        result=self.run_review()
        self.assertFalse(result['gates'][gate],result)
        self.assertEqual(result['prePhysicalReviewStatus'],'hold')
        self.assertFalse(result['physicalDeviceVerified'])
        self.assertFalse(result['publicDeploymentAuthorized'])
    def test_complete(self):
        r=self.run_review();self.assertTrue(all(r['gates'].values()),r)
        self.assertEqual(r['prePhysicalReviewStatus'],'eligible-for-ordinary-use-review')
        self.assertFalse(r['physicalDeviceVerified'])
    def test_fixed_summary_requires_three_comparable_pairs(self):
        d=json.loads((self.perf/'fixed-input.json').read_text())
        d['modes']={'baseline':'lab','candidate':'lab'}
        d['extraQueries']={'baseline':'canvas2d=scene','candidate':'canvas2d=scene'}
        for r in d['samples']:r['browser']={'version':'1','renderer':'software'}
        self.assertEqual(summarize(d,2,B,BS,C,CS)['gate'],'insufficient-comparable-pairs')
        for a in ('baseline','candidate'):
            r=copy.deepcopy(next(r for r in d['samples'] if r['artifact']==a));r['round']=3;d['samples'].append(r)
        self.assertEqual(summarize(d,3,B,BS,C,CS)['gate'],'robust-hosted-comparison')
        d['modes']['baseline']='old-lab'
        self.assertEqual(summarize(d,3,B,BS,C,CS)['gate'],'insufficient-comparable-pairs')
        self.assertEqual(summarize(d,3,B,BS,C,CS,{'baseline':'old-lab','candidate':'lab'})['gate'],'robust-hosted-comparison')
        d['modes']['baseline']='lab'
        d['samples'][0]['sendDriftP95Ms']=1000
        r=summarize(d,3,B,BS,C,CS)
        self.assertEqual(r['gate'],'insufficient-comparable-pairs')
        self.assertEqual(r['allMatchedMedians']['count'],3)
        self.assertEqual(r['comparableMedians']['count'],2)
    def test_wrong_baseline(self):
        self.mutate(self.perf/'workload.json',lambda d:d['artifacts']['baseline'].update(main_sha256='e'*64))
        self.held('workloadComplete')
    def test_duplicate_round(self):
        self.mutate(self.perf/'workload.json',lambda d:d['samples'].__setitem__(5,copy.deepcopy(d['samples'][3])))
        self.held('workloadComplete')
    def test_missing_original_input(self):
        self.mutate(self.perf/'fixed-input.json',lambda d:d['samples'][0].update(coalescedSourceCount=119))
        self.held('fixed-inputComplete')
    def test_duplicate_original_despite_same_count(self):
        self.mutate(self.perf/'fixed-input.json',lambda d:d['samples'][0]['events'].__setitem__(119,copy.deepcopy(d['samples'][0]['events'][118])))
        self.held('fixedInputUniqueOriginalCadence')
    def test_bad_producer_drift(self):
        self.mutate(self.perf/'fixed-input.json',lambda d:d['samples'][0].update(sendDriftP95Ms=1300))
        self.held('fixedInputProducerComparable')
    def test_wrong_device_profile(self):
        self.mutate(self.perf/'workload.json',lambda d:d.update(dpr=1))
        self.held('workloadMatchedWindowsProfile')
    def test_nonfinite_metric(self):
        self.mutate(self.perf/'workload.json',lambda d:d['samples'][0].update(inputP95Ms=float('nan')))
        self.held('workloadComplete')
    def test_incomplete_transfer(self):
        self.mutate(self.perf/'pixels.json',lambda d:d.pop('transfer'))
        self.held('exactUploadPixels')
    def test_wrong_fallback_reason(self):
        self.mutate(self.qual/'visual/results.json',lambda d:d['samples'][2]['candidate'].update(failure='other'))
        self.held('detailRetainedOrSameNativeFallback')
    def test_missing_visual_arm(self):
        self.mutate(self.qual/'visual/results.json',lambda d:d['samples'].pop())
        self.held('windowsAndCompactRetainedVisuals')
    def test_unit_failure(self):
        self.mutate(self.qual/'units.json',lambda d:d['tests'][0].update(status='fail'))
        self.held('units')

if __name__=='__main__':unittest.main()
