"""Compare same-scale rendered captures and original scene registrations."""
import argparse,json
from pathlib import Path
from PIL import Image,ImageChops,ImageEnhance,ImageStat

def compare(before,after,output,baseline_inventory=None,candidate_inventory=None):
    a=Image.open(before).convert('RGB');b=Image.open(after).convert('RGB')
    if a.size!=b.size:raise ValueError(f'Capture sizes differ: {a.size} vs {b.size}')
    diff=ImageChops.difference(a,b)
    max_channel=ImageChops.lighter(ImageChops.lighter(diff.getchannel('R'),diff.getchannel('G')),diff.getchannel('B'))
    histogram=max_channel.histogram()
    pixels=a.width*a.height
    report={'size':list(a.size),'rgb_mean_absolute':ImageStat.Stat(diff).mean,
            'fraction_max_channel_over_10':sum(histogram[11:])/pixels,
            'fraction_max_channel_over_30':sum(histogram[31:])/pixels,
            'max_channel_difference':max(i for i,n in enumerate(histogram) if n)}
    # Locate actual regions with differences, not just a global mean.
    tiles=[]
    for y in range(0,a.height,126):
        for x in range(0,a.width,168):
            rect=(x,y,min(a.width,x+168),min(a.height,y+126))
            tile=diff.crop(rect);mean=sum(ImageStat.Stat(tile).mean)/3
            tiles.append({'bounds':list(rect),'mean_absolute':mean})
    report['highest_difference_regions']=sorted(tiles,key=lambda v:v['mean_absolute'],reverse=True)[:8]
    if baseline_inventory and candidate_inventory:
        old=json.loads(baseline_inventory.read_text());new=json.loads(candidate_inventory.read_text())
        def unique(items):return {i['id']:i for i in items if i['id']}
        av,bv=unique(old['visuals']),unique(new['visuals'])
        changed=[]
        for id,prior in av.items():
            current=bv.get(id)
            if not current:changed.append({'id':id,'change':'missing'});continue
            if prior['bounds']!=current['bounds'] or prior['depth']!=current['depth']:
                changed.append({'id':id,'oldBounds':prior['bounds'],'newBounds':current['bounds'],
                                'oldDepth':prior['depth'],'newDepth':current['depth']})
        report['original_visual_geometry_changes']=changed
        report['added_visual_ids']=sorted(set(bv)-set(av))
        report['control_geometry_equal']=old['controls']==new['controls']
        if old.get('definitions') and new.get('definitions'):
            report['definition_registration_equal']=old['definitions']==new['definitions']
    output.mkdir(parents=True,exist_ok=True)
    ImageEnhance.Brightness(diff).enhance(4).save(output/'diff-x4.png')
    (output/'report.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2))
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--before',type=Path,required=True);p.add_argument('--after',type=Path,required=True)
    p.add_argument('--output',type=Path,required=True)
    p.add_argument('--before-inventory',type=Path);p.add_argument('--after-inventory',type=Path)
    a=p.parse_args();compare(a.before,a.after,a.output,a.before_inventory,a.after_inventory)
