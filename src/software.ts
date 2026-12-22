import {trim,drawTrim} from './trim.ts'
import {lighting,night} from './lighting.ts'
import {capForm,stemHeight} from './caps.ts'
import {Matrix4,LinearSRGBColorSpace,type Object3D,type PerspectiveCamera} from 'three'
import type {Art,BuiltBoard,Key,Layout,Look,Point} from './types.ts'
type Paint=string|CanvasGradient
type Stop=[at:number,color:string]
type Sprite={hash:string,buffer:HTMLCanvasElement,X:number,Y:number}
// Canvas renderer for devices without WebGL. Draw projected, bevelled solids in
// depth order using the same positions, camera and key travel as the GL models.
const {cos,sin,PI,min,max,round}=Math
const colors=new Map<string,string>()
function shade(color:string,t:number,l=0){
 const key=color+':'+t+':'+l,known=colors.get(key)
 if(known)return known
 const x=parseInt(color.slice(1),16)
 const result='rgb('+[x>>16,x>>8&255,x&255].map(v=>round(min(255,max(0,v*t+l)))).join(',')+')'
 if(colors.size<2200)colors.set(key,result)
 return result
}
// Level and color of one RGB triplet in a zone.
function zone(colors:Float32Array,i:number):[level:number,color:string]{
 const [r,g,b]=colors.subarray(i*3,i*3+3),top=max(r,g,b)
 return [top,top<.01?'#000000':'#'+[r,g,b].map(v=>round(v/top*255).toString(16).padStart(2,'0')).join('')]
}
export function software(canvas:HTMLCanvasElement,camera:PerspectiveCamera){
 const g=canvas.getContext('2d')!,clip=new Matrix4(),mv=new Matrix4()
 let dpr:number,W:number,H:number,board:Object3D,scale:number
 const base=document.createElement('canvas'),cache=base.getContext('2d')!
 const stencil=document.createElement('canvas'),ink=stencil.getContext('2d')!
 let old=''
 let c=g
 const canvasHeight=()=>H
 function loc(x:number,y:number,z:number):Point{
  const e=clip.elements,iw=1/(x*e[3]+y*e[7]+z*e[11]+e[15])
  return [(1+(x*e[0]+y*e[4]+z*e[8]+e[12])*iw)*W/2,(1-(x*e[1]+y*e[5]+z*e[9]+e[13])*iw)*H/2]
 }
 function depth(k:{x:number,z:number}){let e=mv.elements;return e[2]*k.x+e[10]*k.z}
 function gradient(a:Point,b:Point,stops:Stop[]){
  const g=c.createLinearGradient(a[0],a[1],b[0],b[1])
  stops.forEach(([p,color])=>g.addColorStop(p,color));return g
 }
 function rr(x:number,y:number,z:number,w:number,h:number,r:number,tilt=0){
  const a=x-w/2,b=x+w/2,d=z-h/2,f=z+h/2
  const pt=(u:number,v:number)=>loc(u,y+tilt*(v-z),v)
  r=Math.min(r,w*.5,h*.5)
  const k=r*.447715
  const p=new Path2D()
  p.moveTo(...pt(a+r,d))
  p.lineTo(...pt(b-r,d));p.bezierCurveTo(...pt(b-k,d),...pt(b,d+k),...pt(b,d+r))
  p.lineTo(...pt(b,f-r));p.bezierCurveTo(...pt(b,f-k),...pt(b-k,f),...pt(b-r,f))
  p.lineTo(...pt(a+r,f));p.bezierCurveTo(...pt(a+k,f),...pt(a,f-k),...pt(a,f-r))
  p.lineTo(...pt(a,d+r));p.bezierCurveTo(...pt(a,d+k),...pt(a+k,d),...pt(a+r,d))
  p.closePath()
  return p
 }
 function fill(p:Path2D,paint:Paint,stroke=0){
  c.fillStyle=paint;c.fill(p)
  if(stroke){c.strokeStyle=paint;c.lineWidth=stroke;c.stroke(p)}
 }
 function shadow(p:Path2D,color:string,blur:number,dx=0,dy=0){
  c.save();c.shadowColor=color;c.shadowBlur=blur*scale*dpr;c.shadowOffsetX=dx*scale*dpr;c.shadowOffsetY=dy*scale*dpr
  c.shadowOffsetX+=W*dpr*3;c.translate(-W*3,0);fill(p,'#14171a');c.restore()
 }
 // Darken what is already on a canvas, before any light goes on top.
 function dusk(c:CanvasRenderingContext2D){
  if(!night.value)return
  c.save();c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-atop'
  c.fillStyle='rgba(6,9,16,'+.8*night.value+')';c.fillRect(0,0,c.canvas.width,c.canvas.height);c.restore()
 }
 function box(x:number,y:number,z:number,w:number,h:number,r:number,col:Paint){fill(rr(x,y,z,w,h,r),col)}
 function setup(b:Layout<Key>){
  const {width:w,depth:d,idx:i,deck}=b,n=b.chassis==='air75',pale=!i,k=i===1,duck=i===2,Y=deck*1.04+1.55,R=b.radius||(n?6.4:k?3.3:2.5),offset=b.offset||0
  const orig=clip.clone()
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const bottom=rr(0,0,0,w-4,d-5,R)
  shadow(bottom,'rgba(30,31,35,.16)',17,6.2,7.6)
  shadow(bottom,'rgba(18,23,27,.21)',7.3,2.9,3.8)
  shadow(bottom,'rgba(17,19,23,.35)',2.4,.46,.61)
  clip.copy(orig)
  const coat=(p:Point,q:Point,stops:[at:number,t:number,l:number][])=>gradient(p,q,stops.map(([u,t,l])=>[u,shade(b.shell!,t,l)]))
  const metal=b.shell?coat(loc(-w/2,5,0),loc(w/2,5,0),[[0,.72,8],[.17,.9,10],[.92,.55,4],[1,.84,10]]):gradient(loc(-w/2,5,0),loc(w/2,5,0),n?[[0,'#888b8b'],[.04,'#b7bbba'],[.21,'#a5a6a8'],[.7,'#898b8d'],[.96,'#838588'],[1,'#b8babc']]:[[0,'#262a2f'],[.04,'#373a3d'],[.34,'#24272a'],[.85,'#17191f'],[1,'#33363b']])
  for(let y=0;y<Y;y+=.38){
   const delta=y/Y, inset=delta<.49?2.65-1.75*delta:delta<.56?.65:0
   fill(rr(0,y,0,w-inset*2,d-inset*2,R),delta<.48?(b.shell?shade(b.base||b.shell,delta<.2?.48:.64):n?(delta<.2?'#727475':'#949698'):'#151619'):delta<.56?(pale?'#646868':'#0f1012'):metal,.65)
  }
  const edge=b.shell?coat(loc(-w/2,Y,-d/2),loc(w/2,Y,d/2),[[0,1.15,38],[.5,.94,10],[1,1.04,20]]):gradient(loc(-w/2,Y,-d/2),loc(w/2,Y,d/2),n?[[0,'#ffffff'],[.42,'#e8eaeb'],[.8,'#fafafa'],[1,'#d2d2d3']]:[[0,'#767c84'],[.5,'#3d3f46'],[1,'#72757d']])
  fill(rr(0,Y-.22,0,w-.16,d-.16,R),edge,.45)
  const top=b.shell?coat(loc(-w*.35,Y,-d/2),loc(w*.26,Y,d*.8),[[0,1,14],[.9,.93,3],[1,.87,0]]):gradient(loc(-w*.35,Y,-d/2),loc(w*.26,Y,d*.8),n?[[0,'#ebeceb'],[.33,'#d6d8d9'],[.62,'#d9dada'],[1,'#cfd0cf']]:[[0,'#444950'],[.35,'#292c32'],[.9,'#313539'],[1,'#252933']])
  fill(rr(0,Y+.12,0,w-1.34,d-1.34,R-.5),top)
  if(duck){
   for(const s of [-1,1]){
    box(s*(w/2-2.18),Y+.24,0,3.7,d-2,1.7,'#171b21')
    box(s*(w/2-2.18),Y+.27,0,2.74,d-2,1.35,'#464950')
    box(s*(w/2-3.83),Y+.3,0,.6,d-5,.3,'#7a7e86')
   }
   if(b.size==='100%')for(let j=0;j<4;j++)box(99+j*5,Y+.9,11,2,2,1,j===0?'#69bdff':'#14171a')
  }
  const slot=rr(0,Y+.15,offset,b.W+(n?2:.9),b.D+(n?2:.9),n?3.8:2)
  if(!b.look){
   fill(slot,b.plate||(n?'#acafaf':'#232426'),.55)
   fill(rr(0,Y+.23,offset,b.W+.25,b.D+.22,n?3.1:2),b.plate||(n?'#393b3d':'#0e1015'))
  }else if(Array.isArray(b.look.openings)){
   for(const [l,t,r,f] of b.look.openings)box((l+r)*9.5-b.W/2,Y+.15,(t+f)*9.5-b.D/2+offset,(r-l)*19,(f-t)*19,3.4,b.plate!)
  }else if(b.look.rim){
   const m=b.look.openings?-2.1:1.5
   for(const k of b.list)fill(rr(k.x,Y+.15,k.z,k.w*19+m,k.h*19+m,m<0?2.7:1),b.plate!,.4)
  }
  for(const p of b.pieces??=trim(b)){
   const y=Y+.34+p.lift+(p.rise||0)-(b.look?.rim||0),x=p.x,z=p.z
   if(p.kind==='dial'){drawKnob(x,y-p.lift,z,p.w,p.lift,p.color,{face:p.draw},0);continue}
   if(p.kind!=='decal'){
    box(x,y-.42,z,p.w+.16,p.h+.16,p.r,shade(p.color,.68))
    box(x,y,z,p.w,p.h,p.r,p.color)
   }
   if(!p.label&&!p.draw)continue
   const art=p.art??=drawTrim(p)!,pt=loc(x,y,z),dx=loc(x+.5,y,z),dz=loc(x,y,z+.5)
   c.save();c.clip(rr(x,y,z,p.w,p.h,p.r))
   c.transform((dx[0]-pt[0])*2,(dx[1]-pt[1])*2,(dz[0]-pt[0])*2,(dz[1]-pt[1])*2,...pt)
   c.drawImage(art,-p.w*.5,-p.h*.5,p.w,p.h);c.restore()
  }
  if(n)for(const s of [-1,1]){
   const x=s*(w/2-3.6),z=-b.D/2+9.5
   box(x,Y+.3,z,2.09,15.9,1.035,pale?'#9da2a6':'#0d0d0f')
  }
  if(n||k){
   for(let j=0;j<2;j++){
    let x=-w*.43+18*j
    if(loc(x,deck*.67,-d/2)[1]<loc(x,Y,-d/2)[1])box(x,deck*.67,-d/2-1,6,2.4,.55,k?'#eb923b':'#999fa2')
   }
  }
 }
 // Knobs on newer boards stand on the deck and carry their own artwork.
 function drawKnob(x:number,y:number,z:number,size:number,tall:number,color:string,look:Partial<Look>,angle:number){
  const paint=(f:number,l=0)=>shade(color,f,l)
  const side=gradient(loc(x-size/2,y,z),loc(x+size/2,y,z),[[0,paint(.62)],[.16,paint(1.15,16)],[.34,paint(1,6)],[.78,paint(.62)],[1,paint(.95,8)]])
  box(x,y,z,size+1.1,size+1.1,size/2+.55,'#0b0b0d')
  if(look.grip==='cross'){
   for(let i=0;i<4;i++)box(x,y+i*.4,z,size,size,size/2,side)
   const at=(a:number,r:number,h:number)=>loc(x+sin(a+angle)*size*r,y+h,z+cos(a+angle)*size*r)
   c.lineCap='round';c.lineWidth=size*.31*scale
   for(let h=1.6;h<=tall;h+=.5)for(const a of [PI/4,3*PI/4]){
    c.strokeStyle=h+.5>tall?paint(1.05,12):paint(.7);c.beginPath();c.moveTo(...at(a,.33,h));c.lineTo(...at(a,-.33,h));c.stroke()
   }
   return
  }
  for(let i=0;i<=16;i++)box(x,y+i*tall/16,z,size,size,size/2,side)
  const top=rr(x,y+tall+.1,z,size-1,size-1,size/2-.5)
  fill(top,gradient(loc(x-6,y,z-4),loc(x+5,y,z+6),[[0,paint(1.02,16)],[1,paint(.92,4)]]))
  if(!look.face)return
  const art=faces.get(look.face)??document.createElement('canvas')
  if(!faces.has(look.face)){art.width=art.height=240;look.face(art.getContext('2d')!,240,240);faces.set(look.face,art)}
  const pt=loc(x,y+tall,z),dx=loc(x+cos(angle),y+tall,z-sin(angle)),dz=loc(x+sin(angle),y+tall,z+cos(angle))
  c.save();c.clip(top);c.transform(dx[0]-pt[0],dx[1]-pt[1],dz[0]-pt[0],dz[1]-pt[1],...pt)
  c.drawImage(art,-size/2,-size/2,size,size);c.restore()
 }
 const faces=new Map<Art,HTMLCanvasElement>()
 function drawKey(k:Key,b:Layout<Key>,angle:number){
  if(k.wheel&&b.look?.dial){drawKnob(k.x,k.node.position.y-stemHeight(b),k.z,...b.look.dial,b.knob!,b.look,angle);return}
  const {x,z,code}=k,Y=k.node.position.y,n=b.chassis==='air75'
  const {w,h:d,H:h,R,tilt:a,top:inset}=capForm(k,b),I=inset+.15
  const u=w-2*I,v=d-2*I,y=Y+h
  const pt=loc(x,y,z),left=loc(x-w/2,y,z),right=loc(x+w/2,y,z)
  const m=1-k.motion*.19
  const bright=(n?.984:.99)-(x/b.width+.15)*.03-(z/b.depth)*.049
  const color=(f:number,l=0)=>shade(k.color,round(f*bright*m*1000)/1000,l)
  const pos=loc(x,b.deck+2,z),delta=Math.hypot(pt[0]-pos[0],pt[1]-pos[1])
  if(delta>scale*h*.34&&b.look?.stand===undefined){
   const y0=b.deck*1.04+2
   for(let j=0;j<=4;j++){
    const parts=k.w>2?[-1,0,1]:[0]
    for(const p of parts)box(x+p*(w*.5-8),y0+j*.86,z,p===0?13:6,13,1.7,j<3?color(.38):color(.25))
   }
  }
  const sh=rr(x+.23,Y-.15,z+.14,w+.21,d+.21,R)
  fill(sh,'rgba(0,0,0,.48)',1.1)
  const steps=max(4,min(12,Math.ceil(delta*.52)))
  let side=gradient(left,right,[[0,color(.75,5)],[.035,color(.87,5)],[.115,color(.73,3)],[.27,color(.66)],[.78,color(.58)],[.95,color(.51)],[1,color(.67,3)]])
  for(let j=0;j<=steps;j++){
   const t=j/steps,inner=I*t*.79
   const sidePath=rr(x,Y+(h-.69)*t,z,w-2*inner,d-2*inner,R-.29*t,a*t)
   fill(sidePath,side,.26)
   const opacity=round((1-t)*.47*100)/100
   if(opacity>0)fill(sidePath,'rgba(9,11,19,'+opacity+')')
  }
  const front=k.mat.uniforms.front?.value?.image as HTMLCanvasElement|undefined
  if(front)wallArt(k,b,front)
  const l=loc(x-w*.38,y,z-d*.48),r=loc(x+w*.38,y,z+d*.49)
  const rim=rr(x,y-.39,z,u+.58,v+.58,R-.4,a)
  fill(rim,gradient(l,r,[[0,color(1.07,19)],[.26,color(1.03,10)],[.7,color(.9,4)],[1,color(.73,6)]]),.39)
  const top=rr(x,y,z,u,v,R-.59,a)
  fill(top,gradient(l,r,[[0,color(.975,14)],[.2,color(.987,9)],[.57,color(.995,1)],[1,color(.97,3)]]))
  c.save();c.clip(top)
  const convex=code==='Space'
  const concave=gradient(loc(x,y,z-v*.5),loc(x,y,z+v*.5),convex?[[0,'#ffffff17'],[.3,'#ffffff0c'],[1,'#1215190e']]:[[0,'#15152510'],[.14,'#3f43500b'],[.5,'#6c6d7701'],[.87,'#ffffff15'],[1,'#ffffff30']])
  fill(top,concave)
  if(k===hovered)fill(top,'#cefff720')
  const dx=loc(x+.5,y,z),dz=loc(x,y+.5*a,z+.5)
  c.transform((dx[0]-pt[0])*2,(dx[1]-pt[1])*2,(dz[0]-pt[0])*2,(dz[1]-pt[1])*2,...pt)
  c.drawImage(k.art,-w/2,-d/2,w,d)
  if(['KeyF','KeyJ'].includes(code)||(b.idx<2&&code==='ArrowUp')){
   c.fillStyle='#00000050';c.beginPath();c.roundRect(-2.6,5.28,5.2,.69,.34);c.fill()
   c.fillStyle=b.idx?'#ffffff52':'#fffffff0';c.beginPath();c.roundRect(-2.64,4.94,5.29,.44,.22);c.fill()
  }
  c.restore()
  if(k.wheel&&b.knob){
   const face=gradient(loc(x-8,y,z),loc(x+7,y,z),[[0,color(.65)],[.16,color(1.12,24)],[.34,color(1,10)],[.78,color(.65)],[1,color(.93,15)]])
   for(let i=0;i<9;i++)box(x,y+i*.38,z,16.8,16.8,8.4,face)
   for(let i=0;i<40;i++){
    const t=i*2*PI/40+angle
    if(depth({x:sin(t),z:cos(t)})<0)continue
    const xx=x+8.35*sin(t),zz=z+8.35*cos(t)
    c.beginPath();c.moveTo(...loc(xx,y,zz));c.lineTo(...loc(xx,y+3,zz))
    c.strokeStyle='#08080870';c.lineWidth=.22*scale;c.stroke()
   }
   box(x,y+3.1,z,16.45,16.45,8.22,color(1.1,28))
   fill(rr(x,y+3.27,z,15.9,15.9,7.95),gradient(loc(x-6,y,z-4),loc(x+5,y,z+6),[[0,color(.98,23)],[1,color(.92,4)]]))
   if(b.knobFace){
    const t=angle-PI/4
    box(x,y+3.35,z,9.8,9.8,4.9,b.knobFace)
    c.beginPath();c.moveTo(...loc(x+sin(t)*3,y+3.4,z+cos(t)*3));c.lineTo(...loc(x-sin(t)*3,y+3.4,z-cos(t)*3))
    c.strokeStyle='#a22d19';c.lineWidth=1.5*scale;c.lineCap='round';c.stroke()
   }else{
    c.beginPath();c.moveTo(...loc(x+sin(angle)*4,y+3.4,z+cos(angle)*4));c.lineTo(...loc(x+sin(angle)*7,y+3.4,z+cos(angle)*7))
    c.strokeStyle='#ffffffb0';c.lineWidth=.65*scale;c.stroke()
   }
  }else if(k.wheel){
   const bottom=rr(x,y+.1,z,13.2,13.2,6.6)
   shadow(bottom,'#69311d80',1.65,.8,1)
   const mat=gradient(loc(x-6.45,y+5,z),loc(x+6.45,y+5,z),[[0,'#9a351e'],[.09,'#d84623'],[.22,'#ff7750'],[.37,'#ff633a'],[.63,'#ed4820'],[.9,'#b62e16'],[1,'#ed5930']])
   for(let j=0;j<=20;j++)fill(rr(x,y+j*.54,z,12.84,12.84,6.42),mat,.49)
   for(let j=0;j<44;j++){
    const t=j*2*PI/44+angle
    if(depth({x:sin(t),z:cos(t)})<0)continue
    const xx=x+6.42*sin(t),zz=z+6.42*cos(t)
    c.beginPath();c.moveTo(...loc(xx,y+.4,zz));c.lineTo(...loc(xx,y+10.5,zz))
    c.strokeStyle='#8c2c1866';c.lineWidth=.14*scale;c.stroke()
   }
   box(x,y+10.98,z,12.68,12.68,6.34,'#ff936c')
   fill(rr(x,y+11.2,z,12.21,12.21,6.1),gradient(loc(x-5,y+11,z-4),loc(x+5,y+11,z+4),[[0,'#ff8769'],[1,'#fc4d28']]))
   const line=(Y:number,dx:number,col:string,width:number)=>{
    c.beginPath();c.moveTo(...loc(x+sin(angle)*4.3+dx,y+Y,z+cos(angle)*4.3))
    c.lineTo(...loc(x-sin(angle)*4.3+dx,y+Y,z-cos(angle)*4.3))
    c.strokeStyle=col;c.lineWidth=width*scale;c.lineCap='round';c.stroke()
   }
   line(11.4,0,'#bd331f',1.34);line(11.47,.31,'#ffe4c4',.4)
  }
 }
 // Where the front wall of a cap lies on screen: its center, and half a unit right and down.
 function wallAt(k:Key,b:Layout<Key>):[Point,Point,Point]{
  const {h:d,H,top}=capForm(k,b),Y=k.node.position.y,at=(dx:number,t:number)=>loc(k.x+dx,Y+H*(1-t),k.z+d/2-top*.9*(1-t))
  const mid=at(0,.5),low=at(0,.5+.5/H)
  return [mid,at(.5,.5),low]
 }
 function wallArt(k:Key,b:Layout<Key>,art:HTMLCanvasElement){
  const [pt,dx,dy]=wallAt(k,b),{w,H}=capForm(k,b)
  c.save();if(k.legend?.place!=='front')c.globalAlpha=.55
  c.transform((dx[0]-pt[0])*2,(dx[1]-pt[1])*2,(dy[0]-pt[0])*2,(dy[1]-pt[1])*2,...pt)
  c.drawImage(art,-w/2,-H/2,w,H);c.restore()
 }
 // Isolate the projected caps so normal typing only redraws moving parts.
 const sprites=new WeakMap<Key,Sprite>()
 function sprite(k:Key,b:Layout<Key>,angle:number,hash:string){
  const live=Boolean(k.motion||k.wheel||hovered===k||scale>7)
  // At night moving keys go through a buffer too, so they can be darkened on their own.
  if(live&&!night.value){
   drawKey(k,b,angle);return
  }
  let stored=sprites.get(k)
  if(live||!stored||stored.hash!==hash){
   const points:Point[]=[]
   for(let i of [-1,1])for(let j of [-1,1])for(let y of [k.rest-5,k.rest+(k.height??b.capHeight)+3])
    points.push(loc(k.x+i*k.w*9.5,y,k.z+j*k.h*9.5))
   if(k.wheel)for(const i of [-1,1])for(const j of [-1,1])points.push(loc(k.x+i*9.5,k.rest+b.capHeight+13,k.z+j*9.5))
   const xs=points.map(a=>a[0]),ys=points.map(a=>a[1])
   const pad=scale*4,X=Math.floor((min(...xs)-pad)*dpr),Y=Math.floor((min(...ys)-pad)*dpr)
   const buffer=stored?.buffer||document.createElement('canvas')
   buffer.width=Math.ceil((max(...xs)+pad)*dpr-X);buffer.height=Math.ceil((max(...ys)+pad)*dpr-Y)
   if(buffer.width>4096||buffer.height>4096){drawKey(k,b,angle);return}
   const save=c
   c=buffer.getContext('2d')!;c.setTransform(dpr,0,0,dpr,-X,-Y);c.imageSmoothingQuality='high'
   drawKey(k,b,angle);dusk(c);c=save
   stored={hash:live?'':hash,buffer,X,Y};sprites.set(k,stored)
  }
  const {buffer,X,Y}=stored
  c.drawImage(buffer,X/dpr,Y/dpr,buffer.width/dpr,buffer.height/dpr)
 }
 // Keys are cached unlit. Light goes under them first, then over the walls and legends.
 const colorOf=(k:Key)=>'#'+k.mat.uniforms.lit.value.getHexString(LinearSRGBColorSpace)
 function under(k:Key,b:Layout<Key>){
  const v=k.halo.material.uniforms.amount.value
  if(v<.02)return
  const y=b.deck*1.04+2.4,color=colorOf(k),lean=k.halo.material.uniforms.side.value*.8
  c.globalAlpha=v*.4;fill(rr(k.x,y,k.z+lean,k.w*19+4,k.h*19+4,4),color)
  c.globalAlpha=v;fill(rr(k.x,y,k.z+lean*.5,k.w*19+.8,k.h*19+.8,3),color)
  c.globalAlpha=1
 }
 function over(k:Key,b:Layout<Key>){
  const {glow,shine,sheer}=k.mat.uniforms
  if(k.wheel||max(glow.value,shine.value,sheer.value)<.02)return
  const {x,z}=k,Y=k.node.position.y,color=colorOf(k)
  const {w,h:d,H,R,tilt:a,top:inset}=capForm(k,b),y=Y+H,I=inset+.15
  const top=rr(x,y,z,w-2*I,d-2*I,R-.5,a),wall=new Path2D()
  wall.rect(0,0,W,canvasHeight());wall.addPath(top)
  c.save();c.clip(wall,'evenodd');c.globalAlpha=min(.8,glow.value*.26+sheer.value*.6);fill(rr(x,Y+.4,z,w,d,R),color);c.restore()
  if(sheer.value>.02){c.globalAlpha=sheer.value*.4;fill(top,color);c.globalAlpha=1}
  if(b.look?.printed)label(k.art,'',shine.value,loc(x,y,z),loc(x+.5,y,z),loc(x,y+.5*a,z+.5),w,d)
  else if(b.look?.clear)label(k.art,'#ffffff',.9,loc(x,y,z),loc(x+.5,y,z),loc(x,y+.5*a,z+.5),w,d)
  else if(shine.value>.02)label(k.art,color,shine.value,loc(x,y,z),loc(x+.5,y,z),loc(x,y+.5*a,z+.5),w,d)
  const front=k.mat.uniforms.front?.value?.image as HTMLCanvasElement|undefined
  if(front&&shine.value>.02&&k.legend?.place==='front')label(front,color,shine.value,...wallAt(k,b),w,H)
 }
 // Artwork recolored as light, or in its own colors where some of it is printed.
 function label(art:HTMLCanvasElement,color:string,alpha:number,at:Point,dx:Point,dz:Point,w:number,d:number){
  const u=stencil.width=Math.ceil(art.width/2),v=stencil.height=Math.ceil(art.height/2)
  ink.drawImage(art,0,0,u,v)
  if(color){ink.globalCompositeOperation='source-in';ink.fillStyle=color;ink.fillRect(0,0,u,v)}
  c.save();c.globalAlpha=min(1,alpha)
  c.transform((dx[0]-at[0])*2,(dx[1]-at[1])*2,(dz[0]-at[0])*2,(dz[1]-at[1])*2,...at)
  c.drawImage(stencil,-w/2,-d/2,w,d);c.restore()
 }
 function desk({b,aura}:BuiltBoard){
  if(!aura)return
  const strength=lighting[b.id].aura!
  for(const [i,p] of aura.points.entries()){
   const [level,color]=zone(aura.colors,i)
   if(level<.02)continue
   const at=loc(p.x,0,p.z),r=scale*52,g=c.createRadialGradient(...at,0,...at,r)
   g.addColorStop(0,color+'b0');g.addColorStop(1,color+'00')
   c.globalAlpha=min(1,level*strength*(.6+.35*night.value));c.fillStyle=g;c.fillRect(at[0]-r,at[1]-r,r*2,r*2)
  }
  c.globalAlpha=1
 }
 function caseLight({b,wash}:BuiltBoard){
  if(!wash)return
  const Y=b.deck*1.04+1.55,{width:w,depth:d}=b,shell=lighting[b.id].shell
  const row=(alpha:number)=>gradient(loc(-w/2,Y,0),loc(w/2,Y,0),wash.points.map((_,i)=>{
   const [level,color]=zone(wash.colors,i)
   return [i/7,color+round(level*alpha*255).toString(16).padStart(2,'0')]
  }))
  if(shell){
   const frame=rr(0,Y+.15,0,w-.2,d-.2,b.radius||3)
   frame.addPath(rr(0,Y+.15,b.offset||0,b.W+.9,b.D+.9,2))
   c.fillStyle=row(shell);c.fill(frame,'evenodd')
   return
  }
  for(const p of b.pieces||[])if(p.art){
   const y=Y+.34+p.lift,mid=zone(wash.colors,3)
   label(p.art,mid[1],mid[0],loc(p.x,y,p.z),loc(p.x+.5,y,p.z),loc(p.x,y,p.z+.5),p.w,p.h)
  }
 }
 let hovered:Key|undefined
 return {
 size(w:number,h:number){
  W=w;H=h;dpr=min(2.25,max(1.75,devicePixelRatio),Math.sqrt(4600000/(w*h)))
  base.width=canvas.width=round(w*dpr);base.height=canvas.height=round(h*dpr);old=''
 },
 draw(obj:BuiltBoard,angle:number,behind:(c:CanvasRenderingContext2D)=>void){
  const {b}=obj
  board=obj.board
  mv.multiplyMatrices(camera.matrixWorldInverse,board.matrixWorld)
  clip.multiplyMatrices(camera.projectionMatrix,mv)
  scale=H*camera.projectionMatrix.elements[5]/(2*clip.elements[15])
  const hash=b.idx+'-'+b.width+'-'+night.value+'-'+clip.elements.join()
  const moved=hash!==old
  if(moved){
   c=cache;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);setup(b);dusk(c);old=hash
  }
  c=g;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height)
  c.setTransform(dpr,0,0,dpr,0,0);desk(obj);behind(c)
  c.setTransform(1,0,0,1,0,0);c.drawImage(base,0,0)
  c.setTransform(dpr,0,0,dpr,0,0);c.imageSmoothingQuality='high'
  caseLight(obj)
  for(const s of obj.cells)box(s.x,b.deck*1.04+1.86+s.rise-(b.look?.rim||0)+s.lift,s.z,s.w,s.h,s.r,shade('#'+s.mat.uniforms.base.value.getHexString(LinearSRGBColorSpace),1-.8*night.value*(1-s.mat.uniforms.emit.value)))
  const keys=b.list.slice().sort((a,b)=>depth(a)-depth(b))
  hovered=keys.find(k=>k.mat.uniforms.hovering.value>0)
  for(const key of keys)under(key,b)
  for(const key of keys){
   if(moved&&!night.value)drawKey(key,b,angle);else sprite(key,b,angle,hash)
   over(key,b)
  }
 }
 }
}
