// Shared literal GLSL computations. Interpolation in the original stencil
// template preserves its complete shader bytes; the analytic sprite path
// uses the same inversion and oriented edge inclusion without tessellation.
export const NATIVE_WORLD_POINT_GLSL=`vec2 p=(vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y)-uProj.zw)/uProj.xy;`;
export const NATIVE_LINE_WIND_GLSL=`float side=(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
  if(a.y<=p.y){if(b.y>p.y&&side>0.)wind++;}
  else if(b.y<=p.y&&side<0.)wind--;`;
