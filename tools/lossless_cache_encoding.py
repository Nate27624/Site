"""Optional build-time lossless image cache encoding, never runtime art edits."""
from io import BytesIO
from pathlib import Path
from PIL import Image

def encode_lossless_webp(native_png: bytes, destination: Path):
    """Preserve every RGBA byte, including transparent pixels.

    This is only an offline candidate encoding; the browser still needs to
    verify native-vs-cached decoded canvas pixels before changing a runtime
    asset format. Do not substitute lossy WebP or resize the authored art.
    """
    image=Image.open(BytesIO(native_png)).convert('RGBA')
    buffer=BytesIO()
    image.save(buffer,format='WEBP',lossless=True,quality=100,method=4,exact=True)
    encoded=buffer.getvalue()
    decoded=Image.open(BytesIO(encoded)).convert('RGBA')
    if decoded.size!=image.size or decoded.tobytes()!=image.tobytes():
        raise ValueError('Lossless WebP did not round-trip native RGBA pixels')
    destination.parent.mkdir(parents=True,exist_ok=True)
    destination.write_bytes(encoded)
    return {'png_bytes':len(native_png),'webp_bytes':len(encoded),'size':image.size}

if __name__=='__main__':
    import argparse,json
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',nargs='+',type=Path)
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args()
    for source in args.source:
        row=encode_lossless_webp(source.read_bytes(),args.output/(source.stem+'.webp'))
        print(json.dumps({'source':source.name,**row}),flush=True)
