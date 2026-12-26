"""Try lossless PNG recompression on generated caches, not authored artwork.

Never changes the source files. Use a separate output directory, review exact
decoded parity and byte counts, then run browser-native parity before updating
the cache and its generation/provenance contract.
"""
from io import BytesIO
from pathlib import Path
import argparse
import hashlib
import json
from PIL import Image

def recompress(native):
    original=Image.open(BytesIO(native))
    if original.mode!='RGBA' or original.info:
        raise ValueError('Expected the native canvas RGBA PNG, without ancillary metadata')
    pixels=original.tobytes()
    dest=BytesIO()
    original.save(dest,format='PNG',optimize=True,compress_level=9)
    candidate=dest.getvalue()
    decoded=Image.open(BytesIO(candidate))
    if decoded.mode!='RGBA' or decoded.size!=original.size or decoded.tobytes()!=pixels:
        raise ValueError('Recompression altered RGBA bytes')
    return candidate if len(candidate)<len(native) else native,hashlib.sha256(pixels).hexdigest()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',nargs='+',type=Path)
    parser.add_argument('--output',required=True,type=Path)
    args=parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    results=[]
    for source in args.source:
        target=args.output/source.name
        if target.exists() and target.resolve()==source.resolve():
            parser.error('Output must not overwrite original artwork')
        native=source.read_bytes()
        encoded,rgba_sha=recompress(native)
        target.write_bytes(encoded)
        result={'source':str(source),'native_bytes':len(native),'optimized_bytes':len(encoded),
                'ratio':len(encoded)/len(native),'rgba_sha256':rgba_sha}
        print(json.dumps(result),flush=True);results.append(result)
    (args.output/'comparison.json').write_text(json.dumps(results,indent=2)+'\n')
if __name__=='__main__':
    main()
