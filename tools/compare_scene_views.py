"""Matched actual art screenshots, inventory and differences across viewports."""
import argparse,json
from pathlib import Path
from inventory_scene import inventory
from compare_visuals import compare

def run(before,after,output,query,viewports):
    output.mkdir(parents=True,exist_ok=True);results={}
    for width,height,render in viewports:
        folder=output/f'{width}x{height}-{render}';folder.mkdir(exist_ok=True)
        a=folder/'baseline.json';b=folder/'candidate.json'
        inventory(before,a,width=width,height=height,render=render,freeze_css=True)
        inventory(after,b,query=query,width=width,height=height,render=render,freeze_css=True)
        compare(a.with_suffix('.png'),b.with_suffix('.png'),folder/'difference',a,b)
        results[folder.name]=json.loads((folder/'difference'/'report.json').read_text())
        (output/'summary.json').write_text(json.dumps(results,indent=2)+'\n')
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--before',required=True,type=Path);p.add_argument('--after',required=True,type=Path)
    p.add_argument('--output',required=True,type=Path);p.add_argument('--query',default='')
    p.add_argument('--view',action='append',default=[],help='WIDTHxHEIGHT:light or :detail')
    a=p.parse_args()
    values=a.view or ['1366x768:light','1440x900:detail','390x844:light','1920x800:detail']
    views=[]
    for value in values:
        size,_,mode=value.partition(':')
        width,height=map(int,size.split('x'))
        if mode not in ('light','detail'):p.error('Use WIDTHxHEIGHT:light or :detail')
        views.append((width,height,mode))
    run(a.before.resolve(),a.after.resolve(),a.output,a.query,views)
