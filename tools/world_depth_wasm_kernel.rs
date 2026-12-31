//! Source-only diagnostic port of c75 fillDepthImage static authored planes.
//! No external crates. Dynamic alpha callback is handled by unchanged JS.
//! Validated descriptors only; no GPU readback, no DOM/Canvas calls.
const MAX_ALPHA: usize = 2_000_000;
const MAX_PIXELS: usize = 65_536;
const MAX_W: usize = 256;
const MAX_PLANES: usize = 64;
const STRIDE: usize = 9;
static mut ALPHA: [u8; MAX_ALPHA] = [0; MAX_ALPHA];
static mut DESC: [f64; MAX_PLANES * STRIDE] = [0.0; MAX_PLANES * STRIDE];
static mut OUTPUT: [u8; MAX_PIXELS * 4] = [0; MAX_PIXELS * 4];
static mut META: [u32; 2] = [0; 2];
static mut OBJECT: [f64; MAX_PIXELS] = [0.0; MAX_PIXELS];
static mut RAIL: [f64; MAX_PIXELS] = [0.0; MAX_PIXELS];
static mut I0: [usize; MAX_W] = [0; MAX_W];
static mut I1: [usize; MAX_W] = [0; MAX_W];
static mut WEIGHT: [f64; MAX_W] = [0.0; MAX_W];
#[no_mangle]
pub extern "C" fn alpha_ptr() -> *mut u8 { std::ptr::addr_of_mut!(ALPHA).cast() }
#[no_mangle]
pub extern "C" fn descriptor_ptr() -> *mut f64 { std::ptr::addr_of_mut!(DESC).cast() }
#[no_mangle]
pub extern "C" fn output_ptr() -> *const u8 { std::ptr::addr_of!(OUTPUT).cast() }
#[no_mangle]
pub extern "C" fn meta_ptr() -> *const u32 { std::ptr::addr_of!(META).cast() }
fn clamp(x: f64, a: f64, b: f64) -> f64 { x.max(a).min(b) }
fn integer(x: f64, max: usize) -> Option<usize> {
    if x.is_finite() && x >= 0.0 && x <= max as f64 && x.fract() == 0.0 { Some(x as usize) } else { None }
}
fn level(alpha: f64) -> usize {
    if alpha < 78.0 { 0 } else if alpha < 139.0 { 1 } else if alpha < 206.0 { 2 } else { 3 }
}
// Descriptor: offset, sourceWidth, sourceHeight, l,t,bw,bh,opacity,isRail.
// Result: actual RGBA bytes with zero RGB (same as fresh ImageData) plus maskedPixels/overlap.
// Return 0 on invalid input. Shared scratch reused; single thread, no reentrancy.
#[no_mangle]
pub extern "C" fn run(
    w: usize, h: usize, count: usize, alpha_len: usize,
    sx: f64, sy: f64, ox: f64, oy: f64, tx: f64, ty: f64,
    unit: f64, point_x: f64, point_y: f64,
) -> u32 {
    let vals = [sx, sy, ox, oy, tx, ty, unit, point_x, point_y];
    if w == 0 || h == 0 || w > MAX_W || h > MAX_W || w*h > MAX_PIXELS ||
       count > MAX_PLANES || alpha_len > MAX_ALPHA || !vals.iter().all(|v| v.is_finite()) ||
       sx <= 0.0 || sy <= 0.0 || unit <= 0.0 { return 0; }
    // The JS caller writes input only between calls. The fixed arrays have
    // disjoint ownership and slices are length-bounded above.
    unsafe {
        let alpha = std::slice::from_raw_parts(std::ptr::addr_of!(ALPHA).cast::<u8>(), alpha_len);
        let descriptors = std::slice::from_raw_parts(std::ptr::addr_of!(DESC).cast::<f64>(), count*STRIDE);
        let object = std::slice::from_raw_parts_mut(std::ptr::addr_of_mut!(OBJECT).cast::<f64>(), w*h);
        let rail = std::slice::from_raw_parts_mut(std::ptr::addr_of_mut!(RAIL).cast::<f64>(), w*h);
        let i0 = std::slice::from_raw_parts_mut(std::ptr::addr_of_mut!(I0).cast::<usize>(), w);
        let i1 = std::slice::from_raw_parts_mut(std::ptr::addr_of_mut!(I1).cast::<usize>(), w);
        let weight = std::slice::from_raw_parts_mut(std::ptr::addr_of_mut!(WEIGHT).cast::<f64>(), w);
        let out = std::slice::from_raw_parts_mut(std::ptr::addr_of_mut!(OUTPUT).cast::<u8>(), w*h*4);
        let meta = std::slice::from_raw_parts_mut(std::ptr::addr_of_mut!(META).cast::<u32>(), 2);
        object.fill(0.0); rail.fill(0.0);
        for d in descriptors.chunks_exact(STRIDE) {
            let Some(off) = integer(d[0], alpha_len) else { return 0; };
            let Some(pw) = integer(d[1], alpha_len) else { return 0; };
            let Some(ph) = integer(d[2], alpha_len) else { return 0; };
            if pw == 0 || ph == 0 || pw.checked_mul(ph).and_then(|x| off.checked_add(x)).map_or(true, |end| end > alpha_len) ||
               !d[3..].iter().all(|v|v.is_finite()) || d[5]<=0.0 || d[6]<=0.0 || d[7]<0.0 || d[7]>1.0 ||
               (d[8]!=0.0 && d[8]!=1.0) { return 0; }
            let (l,t,bw,bh,opacity)=(d[3],d[4],d[5],d[6],d[7]);
            let ax=sx*l+tx-ox-0.5; let ay=sy*t+ty-oy-0.5;
            let left=clamp(ax.ceil(),0.0,w as f64) as usize;
            let right=clamp((ax+sx*bw).ceil(),0.0,w as f64) as usize;
            let top=clamp(ay.ceil(),0.0,h as f64) as usize;
            let bottom=clamp((ay+sy*bh).ceil(),0.0,h as f64) as usize;
            if left>=right||top>=bottom { continue; }
            for px in left..right {
                let x=clamp((px as f64-ax)*pw as f64/(sx*bw)-0.5,0.0,(pw-1) as f64);
                i0[px]=x.floor() as usize; i1[px]=(i0[px]+1).min(pw-1); weight[px]=x-i0[px] as f64;
            }
            let dest: &mut [f64] = if d[8]==1.0 { &mut *rail } else { &mut *object };
            for py in top..bottom {
                let y=clamp((py as f64-ay)*ph as f64/(sy*bh)-0.5,0.0,(ph-1) as f64);
                let b0=y.floor() as usize; let step=y-b0 as f64;
                let r0=off+b0*pw; let r1=off+(b0+1).min(ph-1)*pw;
                for px in left..right {
                    let f=weight[px]; let i=py*w+px;
                    let a=((alpha[r0+i0[px]] as f64*(1.0-f)+alpha[r0+i1[px]] as f64*f)*(1.0-step)+
                           (alpha[r1+i0[px]] as f64*(1.0-f)+alpha[r1+i1[px]] as f64*f)*step)*opacity;
                    dest[i]+=a*(1.0-dest[i]/255.0);
                }
            }
        }
        let mut masked=0u32; let mut covered=0u32;
        let cx=point_x+1.0/unit; let cy=point_y-18.0/unit; let r=11.5/unit; let r2=r*r;
        let attenuation=[0.0,0.2,0.43,0.62];
        for py in 0..h {
            let y=(oy+py as f64+0.5-ty)/sy;
            for px in 0..w {
                let x=(ox+px as f64+0.5-tx)/sx; let i=py*w+px;
                let v=level(object[i]); let dx=x-cx; let dy=y-cy;
                if v!=0 && dx*dx+dy*dy<r2 {covered+=v as u32;}
                let a=(255.0*(1.0-attenuation[v])*(1.0-rail[i]/255.0)).round() as u8;
                if a<255 {masked+=1;}
                out[4*i+3]=a;
            }
        }
        meta[0]=masked;
        meta[1]=if covered as f64*4.0*unit*unit/(sx*sy)>600.0 {1} else {0};
    }
    1
}
