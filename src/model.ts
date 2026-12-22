import {trim,drawTrim,strips} from './trim.ts'
import {lighting,night} from './lighting.ts'
import * as T from 'three'
import {legend} from './legends.ts'
import {printFront} from './print.ts'
import {outline} from './outline.ts'
import {capForm,stemHeight} from './caps.ts'
import type {Art,BuiltBoard,Cell,HaloMaterial,HaloUniforms,Key,KeyDef,Layout,Look,PaintMaterial,PaintUniforms,Zone} from './types.ts'
// Height, inset, corner radius, ambient light and dish depth of one loft section.
type Ring=[h:number,i:number,r:number,a:number,depth?:number]
type Corner=[x:number,z:number]
// Radius of a corner that follows the case, relative to the other three.
const BEND=3.4
const {PI,sin,cos,round}=Math
function col(hex:string){return new T.Color(hex).convertLinearToSRGB()}
function mesh<G extends T.BufferGeometry,M extends T.Material>(parent:T.Object3D,geo:G,mat:M,x=0,y=0,z=0){
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m
}
// Rounded loft. Rings define the wall taper and both rolled edges. The upper
// surface is sampled as a grid of concentric, dished rounded rectangles.
function loft(w:number,d:number,rings:Ring[],dish=0,tilt=0,cyl=false,steps=5,bend=-1){
 const verts:number[]=[],uv:number[]=[],indices:number[]=[],ao:number[]=[]
 let count=0
 rings.forEach(([h,i,r,a,depth=0],row)=>{
  const X=w/2-i,Z=d/2-i
  const n=steps>=5?7:1
  const radii=[0,1,2,3].map(c=>Math.min(X,Z,c===bend?r*BEND:r))
  const append=(x:number,z:number)=>{
   const nx=x/Math.min(9.4,w*.5),nz=z/Math.min(9.4,d*.5)
   const sag=dish*((w>d*1.15)?nz*nz:cyl?Math.pow(x/(w*.405),2):.52*Math.min(1,nx*nx)+.62*Math.min(1,nz*nz))
   verts.push(x,h+sag*depth+z*tilt,z)
   uv.push(x/w+.5,.5-z/d);ao.push(a)
  }
  const turn=(c:number,q:number):Corner=>[[1,1,-1,-1][c]*(X-radii[c])+radii[c]*cos(q),[-1,1,1,-1][c]*(Z-radii[c])+radii[c]*sin(q)]
  for(let c=0;c<4;c++){
   for(let j=0;j<=steps;j++)append(...turn(c,(c-1+j/steps)*PI/2))
   const a=turn(c,c*PI/2),b=turn((c+1)%4,c*PI/2)
   for(let j=1;j<n;j++)append(a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n)
  }
  count=4*(steps+n)
  if(row>0)for(let j=0;j<count;j++){
   const o=(row-1)*count,p=o+j,q=o+(j+1)%count
   indices.push(p,p+count,q,q,p+count,q+count)
  }
 })
 const last=(rings.length-1)*count
 for(let i=1;i<count-1;i++){indices.push(last,last+i+1,last+i,0,i,i+1)}
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('ambient',new T.Float32BufferAttribute(ao,1))
 geo.setIndex(indices);geo.computeVertexNormals();return geo
}
const paintVertex=`
 attribute float ambient;
 varying vec3 vN,vP,vL;
 varying float occ;
 varying vec2 st;
 void main(){
 st=uv;occ=ambient;vL=position;
 vN=normalize(mat3(modelMatrix)*normal);
 vec4 wp=modelMatrix*vec4(position,1.);
 vP=wp.xyz;
 gl_Position=projectionMatrix*viewMatrix*wp;
 }`
const paintFragment=`
 varying vec3 vN,vP,vL;
 varying float occ;
 varying vec2 st;
 uniform vec3 base,lit;
 uniform float metal,mark,glow,pressure,hovering,shine,sheer,led,emit,night;
 uniform sampler2D label;
 #ifdef FRONT
 uniform sampler2D front;
 uniform vec2 wall;
 #endif
 #ifdef WASH
 uniform vec3 wash[8];
 uniform float span;
 vec3 washed(){
  float q=clamp(vP.x/span+.5,0.,1.)*7.;
  int i=int(min(6.,floor(q)));
  return mix(wash[i],wash[i+1],q-float(i));
 }
 #endif
 float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 void main(){
 vec3 N=normalize(vN),V=normalize(cameraPosition-vP);
 vec3 R=reflect(-V,N);
 vec3 L=normalize(vec3(-0.58,1.,-.32));
 float nl=dot(N,L);
 float edge=pow(1.-clamp(dot(N,V),0.,1.),3.);
 float soft=pow(max(0.,dot(N,normalize(L+V))),14.);
 float rim=pow(max(0.,dot(N,normalize(vec3(.72,.46,-.9)))),10.);
 float diffuse=.645+.18*max(0.,N.y)+.164*nl+.04*abs(N.x);
 diffuse*=1.-vP.x*.000107-vP.z*.000185;
 if(mark>.5){
  float dish=clamp((st.y-.5)*1.8,-.7,.7);
  diffuse+=N.y*(-.042*dish-.016+ .018*cos((st.x-.5)*5.));
 }
 float env=smoothstep(-.18,.06,R.y)*.18+.31*pow(max(0.,dot(R,normalize(vec3(-.78,.6,.1)))),12.)+.27*smoothstep(.62,.83,R.y);
 float ink=0.,pale=0.,bleed=0.;
 vec3 pigment=base;
 if(mark>.5&&N.y>.62){
  vec4 l=texture2D(label,st);
  pigment=mix(pigment,l.rgb,l.a);ink=l.a;
  pale=l.a*smoothstep(.3,.6,dot(l.rgb,vec3(.333)));
  // A blurred mip level of the legend gives its glow on the cap.
  vec4 blur=texture2D(label,st,3.2);
  bleed=blur.a;
  #ifdef PRINTED
  // Transparent pixels are black, so dividing by the blurred alpha recovers the ink.
  ink*=smoothstep(.65,.9,dot(l.rgb,vec3(.333)));
  bleed*=smoothstep(.65,.9,dot(blur.rgb,vec3(.333))/max(blur.a,.01));
  #endif
 }
 #ifdef FRONT
 if(N.z>.5&&N.y<.62){
  vec4 l=texture2D(front,vec2(vL.x/wall.x+.5,vL.y/wall.y));
  pigment=mix(pigment,l.rgb,l.a);
  pale=l.a*smoothstep(.3,.6,dot(l.rgb,vec3(.333)));
  #ifdef BACKLIT
  ink=l.a;
  #endif
 }
 #endif
 #ifdef BRUSH
 // Fine horizontal scratches in the metal.
 if(N.y>.62){
  float row=floor(vL.z*4.),run=vL.x*.035+hash(vec2(row,3.))*9.;
  float scratch=mix(hash(vec2(row,floor(run))),hash(vec2(row,floor(run)+1.)),smoothstep(0.,1.,fract(run)));
  pigment*=.93+.14*scratch;
 }
 #endif
 vec3 color=pigment*diffuse+vec3(.043,.045,.05)*soft+vec3(.14)*rim+vec3(.1,.11,.13)*edge;
 color=mix(color,pigment*(.62+.18*nl+.68*env)+.05*edge+.09*soft,metal);
 color*=occ;
 if(mark>.5) {
  color*=1.-.105*pow(max(0.,1.-N.y),1.8);
 }
 if(mark>.5){
  float facing=clamp(N.y,0.,1.);
  color+=.115*exp(-169.*(facing-.832)*(facing-.832))*occ;
  color+=.025*abs(N.x)*occ;
 }
 // At night only faint moonlight is left, and lit parts stand out against it.
 vec3 dusk=color*vec3(.2,.225,.28)+vec3(.05,.066,.1)*(.1+edge+rim)*occ;
 // Keep light legends readable. Dark ones already stand out on pale caps.
 dusk*=1.+1.2*pale;
 color=mix(color,mix(dusk,pigment*1.05+.1*(1.-mark),emit),night);
 #ifdef WASH
 // The case and its lettering take their color from the nearest part of the effect.
 vec3 zone=washed();
 float power=max(zone.r,max(zone.g,zone.b));
 zone/=max(power,.001);
 color=mix(color,zone*(.3+.25*night+.7*color),power*sheer);
 color=mix(color,zone*.84+.16,power*shine*ink);
 #else
 color+=mix(lit,vec3(1.),.16*night)*glow*(1.+2.8*night)*(.018*(1.-night)+.37*pow(max(0.,1.-occ),1.13)+.065*(1.-max(0.,N.y)));
 color=mix(color,lit*(.3+.25*night+.7*color),sheer*(.4+.6*(1.-max(0.,N.y))));
 // Legends are brightest right above the LED.
 float away=led<0.?1.-st.y:st.y;
 color=mix(color,mix(lit,vec3(1.),.16+.16*night),ink*shine*(1.-.55*abs(led)*smoothstep(.25,.85,away)));
 color+=lit*bleed*(1.-ink)*shine*night*.32;
 #endif
 float alpha=1.;
 #ifdef CLEAR
 // Clear plastic shows its edges, its shine and the light inside.
 alpha=min(1.,CLEAR+.5*edge+.35*(1.-occ)+.3*soft+.8*ink+.5*sheer);
 #endif
 #ifdef DECAL
 alpha=ink;
 #endif
 color+=vec3(.006,.024,.028)*hovering;
 color=mix(color,color*.82+lit*.065*min(1.,glow+shine),pressure);
 color+=(hash(gl_FragCoord.xy)-.5)*(.018+.022*metal)*(1.-.65*night);
 gl_FragColor=vec4(color,alpha);
 }`
function paint(color:string,metal=0,canvas:HTMLCanvasElement|null=null){
 const label=canvas?new T.CanvasTexture(canvas):null
 if(label){label.anisotropy=6;label.minFilter=T.LinearMipmapLinearFilter;label.magFilter=T.LinearFilter}
 const uniforms:PaintUniforms={base:{value:col(color)},lit:{value:col('#32e7cf')},metal:{value:metal},mark:{value:label?1:0},label:{value:label},glow:{value:0},hovering:{value:0},pressure:{value:0},shine:{value:0},sheer:{value:0},led:{value:0},emit:{value:0},night}
 return new T.ShaderMaterial({uniforms,vertexShader:paintVertex,fragmentShader:paintFragment}) as PaintMaterial
}
function housing(parent:T.Object3D,w:number,d:number,h:number,r:number,b:number,color:string,met:number,x:number,y:number,z:number){
 return mesh(parent,loft(w,d,[[0,b,r-b,.72],[b*.22,b*.28,r-.25*b,.86],[b,0,r,.96],[h-b,0,r,1],[h-b*.28,b*.24,r-.25*b,1],[h,b,r-b,1],[h,b+.13,r-b-.1,1]],0,0,false,9),paint(color,met),x,y,z)
}
function solid(p:T.Object3D,w:number,h:number,d:number,clr:string,x:number,y:number,z:number){
 const g=new T.BoxGeometry(w,h,d)
 g.setAttribute('ambient',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(1),1))
 return mesh(p,g,paint(clr),x,y,z)
}
function cylinder(p:T.Object3D,rt:number,rb:number,h:number,clr:string,x:number,y:number,z:number,met=0,count=72){
 const g=new T.CylinderGeometry(rt,rb,h,count)
 g.setAttribute('ambient',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(1),1))
 return mesh(p,g,paint(clr,met),x,y,z)
}
function floorShadow(parent:T.Object3D,b:Layout){
 const w=b.width,d=b.depth
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{halfSize:{value:new T.Vector2(w/2,d/2)},night},
 vertexShader:`varying vec2 point;void main(){point=position.xy*vec2(1.,-1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 point;uniform vec2 halfSize;uniform float night;
 float sd(vec2 p, float r){vec2 q=abs(p)-halfSize+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
 void main(){
 float t=clamp(.53-.5*point.y/halfSize.y,0.,1.);
 float a=1.-smoothstep(-6.,4.+t*5.,sd(point-vec2(1.2,1.),6.));
 float b=1.-smoothstep(-13.,14.+t*8.,sd(point-vec2(3.2,3.),6.));
 float c=1.-smoothstep(-29.,33.,sd(point-vec2(9.,8.),11.));
 float d=1.-smoothstep(-46.,65.,sd(point-vec2(13.,14.),18.));
 gl_FragColor=vec4(mix(vec3(.092,.102,.124),vec3(.01,.013,.02),night),((.36-.14*t)*a+.181*b+.125*c+.067*d)*(1.+.3*night));
 }`})
 const shadow=mesh(parent,new T.PlaneGeometry(w+210,d+200),mat)
 shadow.rotation.x=-PI/2;shadow.renderOrder=-1
}
function cap(k:KeyDef,b:Layout,cache:Record<string,T.BufferGeometry>){
 if(k.code==='Knob'&&b.knobFace)return loft(18.2,18.2,[[-3.2,.2,1.6,.4],[-2.8,0,1.8,.5],[1.7,0,1.8,.92],[2,.2,1.7,1],[2.1,.5,1.5,1]])
 const {w,h,H,R,top,tilt,dish,cyl,steps}=capForm(k,b)
 const rs:Ring[]=[[0,.37,R-.28,.4],[.16,.12,R-.12,.43],[.42,0,R,.53],[1,.04,R,.655],
 [H-1.55,top-.38,R-.2,.82,.3],[H-.73,top-.17,R-.2,.91,.7],[H-.36,top-.1,R-.22,.96,.9],
 [H-.16,top+.02,R-.25,.98,1],[H-.04,top+.19,R-.37,1,1],[H,top+.39,R-.54,1,1]]
 const inner=top+.39
 for(let i=1;i<=8;i++)rs.push([H,inner+(Math.min(w,h)/2-.05-inner)*i/8,Math.max(.02,(R-.54)*(1-i/8)),1,1])
 const hash=[w,h,H,tilt,dish,R,top,k.bend].join('/')
 if(!cache[hash])cache[hash]=loft(w,h,rs,dish,tilt,cyl,steps,k.bend)
 return cache[hash]
}
// Traces a loop with rounded corners. Shapes lie in the XY plane, so Z is mirrored.
function trace<P extends T.Path>(path:P,loop:Corner[],r:number,bend=-1){
 loop.forEach((p,i)=>{
  const a=loop.at(i-1)!,b=loop[(i+1)%loop.length]
  const toward=(q:Corner):Corner=>{const d=Math.hypot(q[0]-p[0],q[1]-p[1]),k=Math.min(i===bend?r*BEND:r,d/2)/d;return [p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k]}
  const [x,z]=toward(a),[u,v]=toward(b)
  if(i)path.lineTo(x,-z);else path.moveTo(x,-z)
  path.quadraticCurveTo(p[0],-p[1],u,-v)
 })
 path.closePath();return path
}
// A frame around every group of keys, cut to the outline of the caps unless the look says otherwise.
function bezel(parent:T.Object3D,b:Layout,y:number,h:number,r:number,color:string,metal:number,brushed:boolean){
 const m=.75,openings=b.look?.openings,left=-b.W/2,back=(b.offset||0)-b.D/2
 const {outer,islands}=openings==='keys'?{outer:[],islands:[]}:outline(openings
  ?openings.map(([x,z,u,v])=>[left+x*19,back+z*19,left+u*19,back+v*19])
  :b.list.filter(k=>k.code!=='Knob').map(k=>[k.x-k.w*9.5-m,k.z-k.h*9.5-m,k.x+k.w*9.5+m,k.z+k.h*9.5+m]))
 const x=b.width/2-.35,z=b.depth/2-.35
 const frame=trace(new T.Shape(),[[-x,-z],[x,-z],[x,z],[-x,z]],r*1.35)
 frame.holes=openings==='keys'?b.list.filter(k=>k.code!=='ArrowDown'||k.h>.5).map(k=>{
  // Half-height arrow keys share a cutout.
  const X=k.w*9.5-1.05,half=k.h<.5,Z=half?k.h*19:k.h*9.5-1.05,z=k.z+(half?k.h*9.5:0)
  return trace(new T.Path(),[[k.x+X,z-Z],[k.x+X,z+Z],[k.x-X,z+Z],[k.x-X,z-Z]],2.7,k.bend)
 }):outer.map(loop=>trace(new T.Path(),loop,openings?3.4:1.1))
 const geo=new T.ExtrudeGeometry([frame,...islands.map(loop=>trace(new T.Shape(),loop,.8))],{depth:h-.35,bevelThickness:.35,bevelSize:.35,bevelOffset:-.35,bevelSegments:2,curveSegments:openings?14:5})
 geo.rotateX(-PI/2)
 geo.setAttribute('ambient',new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count).fill(1),1))
 const part=mesh(parent,geo,paint(color,metal),0,y,0)
 if(brushed)part.material.defines={BRUSH:''}
 return part
}
// Light on the desk, colored by the nearest of 16 points around the case.
function desk(parent:T.Object3D,b:Layout,colors:Float32Array,strength:number){
 const {width:w,depth:d}=b
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{halfSize:{value:new T.Vector2(w/2,d/2)},ring:{value:colors},strength:{value:strength},night},
 vertexShader:`varying vec2 point;void main(){point=position.xy*vec2(1.,-1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 point;uniform vec2 halfSize;uniform vec3 ring[16];uniform float strength,night;
 void main(){
 vec2 q=abs(point)-halfSize+8.;
 float d=length(max(q,0.))+min(max(q.x,q.y),0.)-8.;
 vec2 e=point/halfSize;
 float a=fract(atan(e.y,e.x)/6.2831853+1.)*16.;
 int i=int(floor(a))%16;
 vec3 c=mix(ring[i],ring[(i+1)%16],fract(a));
 float m=max(c.r,max(c.g,c.b));
 float t=exp(-max(0.,d+3.)/mix(24.,31.,night))*(1.-smoothstep(55.,95.,d));
 gl_FragColor=vec4(c/max(m,.001),min(1.,m*t*strength*(1.+.6*night)));
 }`})
 const glow=mesh(parent,new T.PlaneGeometry(w+200,d+200),mat,0,.05,0)
 glow.rotation.x=-PI/2;glow.renderOrder=-.5
}
function halo(parent:T.Object3D,k:KeyDef,y:number,led:number){
 const uniforms:HaloUniforms={clr:{value:col('#27ffd7')},amount:{value:0},side:{value:led},night}
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 v;uniform float amount,side,night;uniform vec3 clr;void main(){vec2 a=abs(v-.5);float t=1.-smoothstep(.28,.50,max(a.x,a.y));t*=1.-.45*abs(side)+.9*side*(.5-v.y);gl_FragColor=vec4(mix(clr,vec3(1.),.22*night),min(1.,t*amount*(1.+.9*night)));}`}) as HaloMaterial
 const m=mesh(parent,new T.PlaneGeometry(19*k.w+5,19*k.h+5),mat,k.x,y,k.z)
 m.rotation.x=-PI/2;return m
}
// Scalloped ring around a colored, slotted face.
function crown(p:T.Object3D,tint:string,face:string){
 const wheel=new T.Group(),slot=new T.Group();p.add(wheel)
 cylinder(wheel,7,7,6.5,tint,0,3.25,0,.3)
 for(let i=0;i<18;i++){const a=i*PI/9;cylinder(wheel,1.05,1.05,6.5,tint,sin(a)*6.55,3.25,cos(a)*6.55,.3,16)}
 cylinder(wheel,6.5,7,.45,tint,0,6.72,0,.25)
 cylinder(wheel,5.3,5.3,.06,'#0b0b0c',0,6.97,0)
 cylinder(wheel,4.8,5,.3,face,0,7.1,0,.1)
 wheel.add(slot);slot.position.y=7.22;slot.rotation.y=-PI/4
 housing(slot,1.75,7.4,.08,.87,.03,'#a22d19',0,0,0,0)
 housing(slot,.95,6.6,.06,.47,.02,'#c93a22',0,.2,.06,0)
 return wheel
}
function dial(p:T.Object3D,tint?:string){
 const wheel=new T.Group();p.add(wheel)
 cylinder(wheel,6.5,6.3,.5,tint||'#9f3120',0,.25,0,.37)
 cylinder(wheel,6.45,6.45,10.2,tint||'#ff502e',0,5.5,0,.29)
 cylinder(wheel,6.14,6.45,.49,tint||'#ff764e',0,10.83,0,.25)
 cylinder(wheel,5.92,6.14,.2,tint||'#ff5c37',0,11.17,0,.14)
 for(let i=0;i<44;i++){
  const a=i/44*2*PI
  const m=solid(wheel,.245,9.35,.22,tint||'#ef4923',sin(a)*6.44,5.31,cos(a)*6.44)
  m.rotation.y=a
 }
 housing(wheel,1.32,9.4,.25,.63,.09,tint?'#131723':'#b43319',.12,0,11.24,0)
 housing(wheel,.51,8.85,.13,.24,.04,tint?'#eeeeee':'#ffbf94',.16,.31,11.47,0)
 return wheel
}
// A knob on the deck: a knurled drum with artwork on top. The origin is where it meets the deck.
function knob(parent:T.Object3D,size:number,tall:number,color:string,look:Partial<Look>={},art?:HTMLCanvasElement){
 const wheel=new T.Group(),r=size/2,{grip,marks}=look;parent.add(wheel)
 const ring=(count:number,wide:number,deep:number,h:number,y:number,tint:string)=>{
  for(let i=0;i<count;i++){
   const a=PI+i/count*2*PI,m=solid(wheel,wide,h,deep,tint,sin(a)*(r-deep*.3),y,cos(a)*(r-deep*.3))
   m.rotation.y=a
  }
 }
 cylinder(wheel,r+.55,r+.55,.24,'#0b0b0d',0,.12,0,.1)
 if(grip==='cross'){
  cylinder(wheel,r,r,1.6,color,0,1,0,.2)
  for(const s of [-1,1]){
   const arm=housing(wheel,size*.98,size*.33,tall-1.4,size*.165,.4,color,.16,0,1.4,0)
   arm.rotation.y=s*PI/4
  }
  housing(wheel,size*.52,size*.52,tall-1.42,size*.12,.4,color,.16,0,1.4,0)
  return wheel
 }
 cylinder(wheel,r-.12,r-.12,tall-.5,color,0,tall/2-.25,0,.22)
 cylinder(wheel,r-.6,r-.12,.5,color,0,tall-.25,0,.4)
 if(grip==='ribs')ring(18,1.5,1.1,tall*.8,tall*.4,color)
 else if(!grip)ring(round(r*9),.3,.42,tall-1.3,tall/2-.2,color)
 if(marks)ring(3,1.3,.5,tall-.6,tall/2-.25,marks)
 // A finely divided disc, so the shader lights it like the top of a cap.
 const top=new T.CircleGeometry(r-.6,72)
 top.setAttribute('ambient',new T.Float32BufferAttribute(new Float32Array(top.attributes.position.count).fill(1),1))
 top.rotateX(-PI/2)
 mesh(wheel,top,paint(color,.12,art||null),0,tall+.02,0)
 return wheel
}
function faceArt(face:Art){
 const image=document.createElement('canvas');image.width=image.height=320
 face(image.getContext('2d')!,320,320);return image
}
export function build(b:Layout):BuiltBoard{
 const root=new T.Group(),board=new T.Group(),cache:Record<string,T.BufferGeometry>={}
 const {idx,width:w,depth:d,deck:Y}=b,n=b.chassis==='air75',pale=idx===0,duck=idx===2,light=lighting[b.id]
 let aura:Zone|undefined,wash:Zone|undefined
 if(light.aura){
  aura={colors:new Float32Array(48),points:Array.from({length:16},(_,i)=>({x:cos(i*PI/8)*w/2,z:sin(i*PI/8)*d/2}))}
  desk(root,b,aura.colors,light.aura)
 }
 // Parts of the case that light up share one row of colors.
 const lit=(part:T.Mesh<T.BufferGeometry,PaintMaterial>,sheer:number,shine:number)=>{
  wash??={colors:new Float32Array(24),points:Array.from({length:8},(_,i)=>({x:(i/7-.5)*w,z:shine?-d/2:0}))}
  part.material.defines={WASH:''}
  part.material.uniforms.sheer.value=sheer;part.material.uniforms.shine.value=shine
  Object.assign(part.material.uniforms,{wash:{value:wash.colors},span:{value:w}})
 }
 floorShadow(root,b);root.add(board)
 board.rotation.x=b.angle*PI/180;board.position.y=d/2*sin(board.rotation.x)+1.2
 const r=b.radius||(n?6.4:duck?2.55:3.1),offset=b.offset||0,look=b.look
 const base=housing(board,w-(duck?3:5),d-(duck?4:5),Y*.53,r-.6,.96,b.base||b.shell||(n?'#d9dcde':'#181a20'),.12,0,0,0)
 if(!look?.openings)housing(board,w-.8,d-.8,.66,r,.2,pale?'#777f87':'#13161a',.3,0,Y*.49,0)
 // A frame with its own openings is one piece with the sides of the case and covers the rest.
 const whole=look?.openings?2:0
 const shell=housing(board,w-whole,d-whole,Y*.53+1.55,r,n?.87:.54,b.shell||(n?'#c9cbcc':duck?'#30363f':'#2e3035'),n?.76:.26,0,Y*.51,0)
 if(light.shell)for(const part of b.base?[shell]:[base,shell])lit(part,light.shell,0)
 const y=Y*1.04+1.55,rim=look?.rim||0,lift=look?.lift||0
 if(look?.brushed&&!rim)shell.material.defines={...shell.material.defines,BRUSH:''}
 if(rim){
  housing(board,w-3,d-3,.4,r-.7,.15,b.plate!,.1,0,y-.18,0)
  const from=whole?Y*.51:y-.6
  const frame=bezel(board,b,from,y+rim-from,r,b.shell!,.26,Boolean(look?.brushed))
  if(look?.wedge){
   // Pull the lower edge down to the desk, which the deck leans away from.
   const p=frame.geometry.attributes.position,a=board.rotation.x
   for(let i=0;i<p.count;i++)if(p.getY(i)<.5)p.setY(i,p.getY(i)-from-(.7+(d/2-p.getZ(i))*sin(a))/cos(a))
  }
  if(light.shell)lit(frame,light.shell,0)
 }
 if(!look){
 housing(board,b.W+(n?1.7:.85),b.D+(n?1.7:.85),.48,Math.min(3.4,r-.7),.18,b.plate||(n?'#939497':'#16181e'),.25,0,y-.25,offset)
 housing(board,b.W+.22,b.D+.22,.55,2,.19,b.plate||(n?'#393d40':'#0d0e12'),0,0,y-.22,offset)
 }
 for(const p of trim(b)){
  const art=drawTrim(p),at=y+(look?.1:.34)+(p.rise||0)
  if(p.kind==='dial'){knob(board,p.w,p.lift,p.color,{},art).position.set(p.x,at,p.z);continue}
  if(p.kind==='decal'){
   const flat=new T.PlaneGeometry(p.w,p.h).rotateX(-PI/2)
   flat.setAttribute('ambient',new T.Float32BufferAttribute([1,1,1,1],1))
   const ink=mesh(board,flat,paint(p.color,.04,art),p.x,at+p.lift,p.z).material
   ink.defines={DECAL:''};ink.transparent=true;ink.depthWrite=false
   continue
  }
  const part=housing(board,p.w,p.h,p.lift,p.r,Math.min(.135,p.lift*.4),p.color,.18,p.x,at,p.z)
  if(p.kind==='metal'){part.material.defines={BRUSH:''};part.material.uniforms.metal.value=.3}
  if(art){part.material.dispose();part.material=paint(p.color,.04,art);if(p.kind==='screen')part.material.uniforms.emit.value=1;if(b.id==='fal')lit(part,0,1)}
 }
 if(n)for(const s of [-1,1]){
  const x=s*(w/2-3.6),z=-b.D/2+9.5
  housing(board,2.03,15.8,.55,1,.16,pale?'#858a8f':'#0d0d0f',pale?.6:.2,x,y-.22,z)
 }
 const cells:Cell[]=strips(b).map(s=>({...s,mat:housing(board,s.w,s.h,s.lift,s.r,.08,s.off,0,s.x,y+.31+s.rise,s.z).material}))
 if(duck){
  for(const s of [-1,1]){
   housing(board,3.8,d-.5,Y*.58,1.75,.6,'#383e48',.34,s*(w/2-2),Y*.5,0)
   housing(board,1.05,d-4,.52,.5,.16,'#666d79',.65,s*(w/2-3.55),y-.36,0)
  }
  if(b.size==='100%')for(let j=0;j<4;j++)cylinder(board,.88,.88,.4,j===0?'#69bdff':'#14171a',99+j*5,y+.53,11)
 }
 if(!look?.wedge)for(const side of [-1,1])for(const front of [-1,1]){
  housing(board,25,8,2.3,2.4,.56,'#363939',.1,side*(w/2-26),-1.3,front*(d/2-9))
 }
 // Rear USB-C socket, connector and sliders
 const xx=look?.port!==undefined?look.port*w:duck?-w*.32:n?0:-w*.28,yy=look?.wedge?-1.4:Y*.66,zz=(whole?1.3:0)-d/2
 const port=housing(board,10.5,4.2,.83,1.85,.22,'#8d9296',.75,xx,yy,zz+.23)
 port.rotation.x=-PI/2
 const hole=housing(board,9,3.1,.7,1.5,.22,'#1a1c20',0,xx,yy,zz-.4);hole.rotation.x=-PI/2
 solid(board,6,.64,1.5,'#757e8b',xx,yy,zz-.5)
 if(n||idx===1)for(let i=0;i<2;i++){
  const x=-w*.43+18*i
  solid(board,11,3,1,'#242831',x,Y*.64,-d/2)
  solid(board,5,2.6,2.3,idx===1?'#f88629':'#a3a6a9',x-1.8,Y*.64,-d/2-.6)
 }
 for(const k of b.list){
  const node=new T.Group(),rest=y+stemHeight(b),H=k.height??b.capHeight
  board.add(node);node.position.set(k.x,rest,k.z)
  const turns=k.code==='Knob',flat=k.height!==undefined
  const deep=Math.min(13,k.h*19-3)
  if(turns&&look){
   // Knobs stand on the deck itself.
  }else if(look?.stand!==undefined){
   // The cutout leaves nothing to see below the cap.
  }else if(flat){
   solid(board,13,rest-y,deep,b.plate||b.shell!,k.x,y+(rest-y)/2,k.z)
  }else if(look?.lift||look?.clear){
   housing(board,13.9,13.9,3.4+lift,1.2,.4,look.housing!,.1,k.x,y+.2,k.z)
   housing(board,10.4,10.4,1.7,1,.5,look.housing!,.1,k.x,y+3.5+lift,k.z)
   solid(board,4.2,3.4,4.2,look.stem!,k.x,y+4.6+lift,k.z)
  }else solid(board,13,3.2,deep,look?.housing||(duck?'#343740':idx===1?'#423f40':pale||b.form?'#a8aaae':'#2b2829'),k.x,y+1.87,k.z)
  if(!turns&&!flat&&look?.stand===undefined){
   if(!look?.lift&&!look?.clear)solid(board,10,3.5,deep-3,look?.stem||(duck?'#c48483':idx===1?'#a63330':pale||b.form?'#dbdad8':'#b3493d'),k.x,y+2.4,k.z)
   if(k.w>=2)for(const sign of [-1,1])solid(board,5.2,3.6,8,pale?'#dddde1':look?.clear?'#ece6da':'#31343a',k.x+sign*(k.w>4?49:11.65),y+2.3,k.z)
  }
  const glow=halo(board,k,y+.69,light.led)
  const art=legend(k,idx),mat=paint(k.color,0,art)
  mat.uniforms.led.value=light.led
  if(k.front||k.legend?.place==='front'){
   const front=new T.CanvasTexture(printFront(k,H))
   front.anisotropy=6
   Object.assign(mat.uniforms,{front:{value:front},wall:{value:new T.Vector2(k.w*19-1,H)}})
   mat.defines=k.legend?.place==='front'?{FRONT:'',BACKLIT:''}:{FRONT:''}
  }
  if(look?.printed)mat.defines={...mat.defines,PRINTED:''}
  const glassy=(look?.clear||k.clear)&&!turns
  if(glassy){mat.defines={...mat.defines,CLEAR:k.clear?'.76':'.2'};mat.transparent=true}
  const outer=Math.abs(k.x)+k.w*9.5>b.W/2-1||Math.abs(k.z-offset)+k.h*9.5>b.D/2-1
  const body=mesh(node,cap(k,b,cache),mat)
  let wheel:T.Group|undefined
  if(turns&&look?.dial){
   const [size,tall]=look.dial
   wheel=knob(node,size,tall,b.knob!,look,look.face&&faceArt(look.face))
   wheel.position.y=y+rim-rest;body.visible=false
  }else if(turns){
   wheel=b.knob&&b.knobFace?crown(node,b.knob,b.knobFace):dial(node,b.knob)
   wheel.position.y=b.knobFace?2:b.capHeight-.09
   if(b.knob&&!b.knobFace)wheel.scale.set(1.25,.3,1.25)
  }
  if(['KeyF','KeyJ'].includes(k.code)||(idx<2&&k.code==='ArrowUp')){
   const bump=housing(node,5.2,.87,.35,.4,.13,idx>2?k.color:n?'#e2e1e1':duck?'#3f4b5e':'#747780',0,0,b.capHeight+(duck||b.profile==='high'?-.18:.08),duck||b.profile==='high'?4.65:5.65)
   if(glassy){bump.material.defines={CLEAR:'.35'};bump.material.transparent=true}
  }
  const tall=turns&&look?.dial?y+rim+look.dial[1]-rest:H+(turns?b.knob?3.4:11:0),wide=turns&&look?.dial?look.dial[0]:0
  const pick=mesh(node,new T.BoxGeometry(wide||k.w*19-.65,tall,wide||k.h*19-.65),new T.MeshBasicMaterial(),0,tall/2,0)
  pick.visible=false
  const key:Key=Object.assign(k,{node,body,halo:glow,pick,wheel,art,mat,rest,motion:0,speed:0,aim:0,hit:-Infinity,freed:-Infinity,press:0,turn:0,heat:0,spill:turns?0:light.spill*(outer?light.edge||1:1)})
  pick.userData.key=key
 }
 // Every key in the list has its meshes now.
 return {root,board,b:b as Layout<Key>,cells,aura,wash}
}
export function dispose(root:T.Object3D){
 root.traverse(m=>{
  if(!(m instanceof T.Mesh))return
  const {geometry,material}=m as T.Mesh<T.BufferGeometry,T.Material>
  geometry.dispose()
  if(material instanceof T.ShaderMaterial)for(const name of ['label','front','haze'])material.uniforms[name]?.value?.dispose()
  material.dispose()
 })
}
