// The color and depth buffers share the same projection and subpixel offset.
// Sample the linear HDR image before ACES, with no history across seeks.
export const depthLens = `
uniform sampler2D depthSource;
uniform vec4 lens;
uniform vec2 pixel;
uniform vec3 sunlight;
uniform bool polished;
float meters(vec2 uv) {
 float d=texture2D(depthSource,uv).x;
 return lens.x*lens.y/(lens.y-d*(lens.y-lens.x));
}
vec3 resolveLens(vec2 uv){
 float z=meters(uv);
 float blur=min(.006,lens.w*.006*abs(z-lens.z)/max(.05,z));
 vec4 center=texture2D(source,uv);
 vec3 color=center.rgb;
 float paper=1.-smoothstep(.08,.28,abs(center.a-.5));
 if(polished)blur*=1.-paper;
 float weight=1., occlusion=0.;
 vec2 direction=vec2(1.,0.);
 vec2 ratio=vec2(pixel.x/pixel.y,1.);
 float extent=clamp(.062/z,2.*pixel.y,.019);
 for(int i=0;i<12;i++){
  direction=mat2(-.73737,.67549,-.67549,-.73737)*direction;
  vec2 tap=ratio*direction*sqrt((float(i)+.5)/12.);
  float delta=z-meters(uv+tap*extent);
  occlusion+=smoothstep(.014,.082,delta)*(1.-smoothstep(.12,.43,delta));
  if(blur>pixel.y*.48){
   vec2 coord=uv+tap*blur;
   float other=meters(coord);
   float w=smoothstep(-.34,-.018,other-z);
   color+=texture2D(source,coord).rgb*w;
   weight+=w;
  }
 }
 color/=weight;
 color*=1.-vec3(.31,.27,.22)*occlusion*(1.-paper)/12.;
 if(polished && paper>.01){
  // A narrow warm edge only on the light-facing silhouette of paper layers.
  vec2 offset=normalize(vec2(.6,.8)+sunlight.xy*.25)*pixel*1.35;
  float behind=meters(uv+offset)-z;
  float edge=smoothstep(.24,.65,behind)*smoothstep(.055,.36,max(color.r,color.g));
  color+=vec3(.036,.027,.016)*edge*paper;
 }
 if(sunlight.z>0.){
  vec2 ray=sunlight.xy-uv;
  float haze=0.;
  for(int j=1;j<=10;j++){
   vec2 coord=uv+ray*(float(j)*.087);
   haze+=smoothstep(.995,1.,texture2D(depthSource,coord).r);
  }
  color+=vec3(1.,.72,.38)*haze*.002*sunlight.z*(1.-smoothstep(.03,.42,length(ray)))*(1.-paper);
 }
 return color;
}
`;
