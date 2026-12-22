import type {Layout,Strip,Trim} from './types.ts'
import {planStrips,planTrim} from './lineup.ts'
// Physical deck parts in millimetres. Both renderers share the same artwork.
export function trim(b:Layout):Trim[]{
 if(!b.id||!b.form)return []
 if(b.form==='custom')return planTrim(b)
 const out:Trim[]=[],{width:w,depth:d,id,shell,offset}=b
 const add=(x:number,z:number,width:number,height:number,color:string,r=1,label='',ink='#d6dae0',lift=1)=>{
  const p:Trim={x,z,w:width,h:height,r,label,color,lift,ink}
  out.push(p);return p
 }
 const hole='#17181d',back=-d/2,top=offset-b.D/2+9.5,right=w/2
 const roller=(x:number,z:number,c:string)=>add(x,z,29,9,c,1.2,'roller','#18191e',2.1)
 const lamp=(x:number,z:number)=>add(x,z,2,2,'#7adacc',1)
 switch(id){
  case 'k2':
   for(let s of [-1,1])add(s*(right-3.7),0,6.8,d-1.3,'#b3794c',.65,'wood','#83512c',1.25)
   break
  case 'woot':add(right-26,9,35,3.85,'#17191f',1.9);break
  case 'azoth':
   add(right-27,top,36.8,16.9,'#13151a',1.45,'ROG','#e7ecf9',1.1)
   add(right-5,top,6.4,12,'#242930',1,'roller','#111218',3)
   break
  case 'apex':
   add(right-50,top,50,16,'#0d1017',2.1,'SteelSeries','#e9f4ff')
   add(right-15,top-2,14,8,'#3c3d41',1,'roller','#101118',2)
   add(right-15,top+6,12,4,'#16171b',1.6);break
  case 'k70':
   add(0,back+14,116,18,'#16171a',1.6,'C O R S A I R','#e9eaec')
   for(let i=0;i<3;i++)add(-right+16+i*17,back+14,16,12,'#25262b',1.4,['M','☼','L'][i])
   roller(right-25,back+13,'#55565a')
   add(right-51,back+13,15,11,hole,1.2,'Mute');break
  case 'g713':case 'gpro':case 'g515': {
   const dark=id==='g515',pro=id==='gpro',z=back+(dark?10:12)
   const fill=dark?'#27282d':'#f2f3f6',tone=dark?'#bdbfc7':'#797e89'
   add(0,z,w-4,dark?17:19,dark?'#505157':shell,3)
   if(!dark)add(-right+18,z,13,13,shell,1.6,'G','#8c95a1',1.6)
   for(let j=0;j<(dark?3:4);j++)add(-right+(dark?23:40)+j*16,z,9.6,9.6,fill,4.8,['1','2','M','☼'][j],tone,2.4)
   if(!dark){
    for(let j=0;j<5;j++)add(right-117+15*j,z,10,10,fill,5,['◀','Ⅱ','▶','■','♪'][j],tone,2.4)
    roller(right-29,z,pro?'#64656b':'#e6e8ee')
   }else add(right-44,z,55,8,'#505157',1,'CAPS    ·     G515',tone,1.4)
   break
  }
  case 'glorious':add(right-23,offset-b.D/2+28,39,12.6,'#b88c49',1,'G L O R I O U S','#523315');break
  case 'fal':add(0,back+3.9,w-5,5.9,'#82796c',1,'R E P U B L I C     O F     G A M E R S','#fff3d4');break
  case 'rv3':add(98,7,54,14,'#161619',.8,'1     A     G     M      ●','#bfddce');break
  case 'w60':add(-right+3.9,-22,4.7,28,'#f5c828',1,'strap','#15171c');break
  case 'k65':for(let i=0;i<3;i++)lamp(right-14,16+i*4);break
  case 'v5':add(right-19.5,19,28,13,'#e6e8ea',.85,'XTRFY','#a1a3a6');break
  case 'dragon':
   for(let s of [-1,1])add(0,s*(d/2-4.3),w-6,7,'#283c44',2,'wave','#b08c50',.57)
   break
 }
 return out
}
// Light bars and other lit parts outside the keys.
export function strips(b:Layout):Strip[]{
 if(b.form==='custom')return planStrips(b)
 const out:Strip[]=[],{width:w,depth:d,id}=b,offset=b.offset||0,right=w/2
 const bar=(n:number,cell:(i:number,u:number)=>Omit<Strip,'u'>)=>{
  for(let i=0;i<n;i++){const u=n>1?i/(n-1):0;out.push({...cell(i,u),u})}
 }
 switch(id){
  case 'air75':case 'raycast':
   for(const s of [-1,1])bar(10,i=>({x:s*(right-3.6),z:-b.D/2+9.5+(4.5-i)*1.49,w:1.26,h:1.31,r:.34,rise:0,lift:.26,off:id==='raycast'?'#4b4140':'#c3cbce'}))
   break
  case 'woot':bar(14,(_,u)=>({x:right-26+(u-.5)*31,z:9,w:2.05,h:2.1,r:.5,rise:1,lift:.24,off:'#2b2f38'}));break
  case 'rv3':bar(10,(_,u)=>({x:98+(u-.5)*40,z:12.2,w:2.2,h:.95,r:.4,rise:1,lift:.2,off:'#292d2a',meter:true}));break
  case 'glorious':
   for(const s of [-1,1])bar(12,(_,u)=>({x:s*(right-2.4),z:(.5-u)*(d-24),w:1.7,h:(d-24)/11-.3,r:.5,rise:0,lift:.4,off:'#d9a6ae'}))
   // The badge sits on top of its own lit frame.
   bar(1,()=>({x:right-23,z:offset-b.D/2+28,w:41.4,h:15,r:1.6,rise:0,lift:.5,off:'#8d4550'}))
   break
 }
 return out
}
export function drawTrim(p:Trim):HTMLCanvasElement|undefined{
 if(!p.label&&!p.draw)return
 const image=document.createElement('canvas'),scale=p.draw?11:7,W=image.width=Math.round(scale*p.w),H=image.height=Math.round(scale*p.h)
 const c=image.getContext('2d')!
 if(p.draw){p.draw(c,W,H);return image}
 c.strokeStyle=c.fillStyle=p.ink
 if(p.label==='wood'){
  c.globalAlpha=.45
  for(let i=0;i<19;i++){
   c.beginPath()
   for(let z=0;z<=H;z+=3)c.lineTo(i*W/18+2*Math.sin(.04*z+i)+2*Math.sin(.018*z+i/4),z)
   c.stroke()
  }
 }else if(p.label==='roller'){
  for(let x=2;x<W;x+=6){c.fillStyle='#00000060';c.fillRect(x,0,2,H);c.fillStyle='#ffffff48';c.fillRect(x+2,0,2,H)}
 }else if(p.label==='wave'){
  for(let x=0;x<W;x+=56)for(let r=6;r<=28;r+=5){c.beginPath();c.arc(x,H*.85,r,Math.PI,2*Math.PI);c.stroke()}
 }else{
  const vertical=p.label==='strap'
  c.translate(W/2,H/2)
  if(vertical)c.rotate(-Math.PI/2)
  c.textAlign='center';c.textBaseline='middle'
  c.font=(p.label==='ROG'?'italic 850 ':'650 ')+Math.round((vertical?W:H)*(p.label==='G'?.8:.49))+'px Inter, sans-serif'
  c.fillText(vertical?'WOOTING':p.label,0,0,(vertical?H:W)*.83)
 }
 return image
}
