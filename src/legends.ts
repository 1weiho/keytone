import {icons,raycast} from './raycast.ts'
import type {KeyDef,Point} from './types.ts'
import {print} from './print.ts'
const turns:Record<string,number>={ArrowRight:0,ArrowDown:1,ArrowLeft:2,ArrowUp:3}
export function legend(k:KeyDef,id:number){
 if(k.legend)return print(k)
 const {code,label,shift}=k,n=id===0,keychron=id===1,duck=id===2
 const W=Math.round(k.w*192),H=k.h*192, canvas=document.createElement('canvas')
 canvas.width=W;canvas.height=H
 const c=canvas.getContext('2d')!, ink=k.ink||(n?'#35373b':'#fcfcff'),gold='#ffc452'
 c.translate(W/2,H/2);c.lineCap='round';c.lineJoin='round';c.strokeStyle=c.fillStyle=ink
 function text(t:string,x:number,y:number,size:number,weight=500,fill=ink,align:CanvasTextAlign='center'){
  c.font=weight+' '+size+'px Inter, Arial, sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillStyle=fill
  c.fillText(t,x,y+size*.035,W-(duck?76:57))
 }
 function line(points:Point[],width=4){
  c.lineWidth=width;c.beginPath()
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()
 }
 function arc(x:number,y:number,r:number,a=0,b=Math.PI*2){
  c.lineWidth=4;c.beginPath();c.arc(x,y,r,a,b);c.stroke()
 }
 function symbol(i:number){
  c.save();c.translate(0,-32);c.scale(.91,.91)
  if(i<=2){
   arc(0,0,i===1?9:12)
   for(let a=0;a<8;a++){c.rotate(Math.PI/4);line([[0,18],[0,i===1?20:24]])}
  }else if(i===3||i===4&&keychron){
   c.lineWidth=4
   for(let a=0;a<4;a++){let x=a%2*22-19,y=Math.floor(a/2)*22-19;c.beginPath();c.roundRect(x,y,15,15,4);c.stroke()}
  }else if(i===4){arc(-5,-5,15);line([[7,6],[21,20]])}
  else if(i===5||i===6&&keychron){
   if(keychron){line([[-24,11],[24,11]]);for(let a=-2;a<=2;a++)line([[a*9,0-Math.cos(a*.6)*8],[a*11,-4-Math.cos(a*.6)*12]])}
   else{arc(0,-6,9);line([[-16,-4],[-16,0],[-13,6],[-7,11],[0,12],[7,11],[13,6],[16,0],[16,-4]]);line([[0,12],[0,20]])}
  }else if(i===6){
   c.lineWidth=4;c.beginPath();c.moveTo(2,-20);c.bezierCurveTo(-33,-15,-17,30,13,16);c.lineTo(20,9);c.bezierCurveTo(-2,15,-6,-12,2,-20);c.stroke()
  }else if(i<10){
   if(i===7)c.scale(-1,1)
   if(i===8){line([[-19,-14],[2,0],[-19,14],[-19,-14]]);line([[11,-14],[11,14]]);line([[21,-14],[21,14]])}
   else for(let x of [-23,1])line([[x,-14],[x+20,0],[x,14],[x,-14]])
  }else{
   line([[-21,-7],[-12,-7],[-2,-17],[-2,17],[-12,7],[-21,7],[-21,-7]])
   if(i===10)line([[-20,21],[19,-20]])
   else for(let j=0;j<(i===11?1:3);j++)arc(-5,0,13+j*8,-.76,.76)
  }
  c.restore()
 }
 if(k.brand==='raycast'){
  const icon=icons[code]
  if(icon){
   const path=new Path2D(icon.path),s=48/icon.box
   c.scale(s,s);c.translate(-icon.box/2,-icon.box/2);c.lineWidth=1.5
   if(icon.stroke)c.stroke(path);else c.fill(path,icon.rule)
  }else if(code==='Escape'){
   c.fillStyle='#77777c'
   for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)if(Math.abs(i*j)<9){c.beginPath();c.arc(i*17,j*17,1.9,0,7);c.fill()}
  }else if(code==='CapsLock'){
   c.beginPath();c.moveTo(0,-25)
   for(let i=1;i<=4;i++){const a=i*Math.PI/2;c.quadraticCurveTo(5*Math.sin(a-Math.PI/4),-5*Math.cos(a-Math.PI/4),25*Math.sin(a),-25*Math.cos(a))}
   c.fill()
  }else if(code.startsWith('Arrow')){
   c.rotate(turns[code]*Math.PI/2)
   line([[-17,0],[17,0]]);line([[5,-12],[17,0],[5,12]])
  }else if(/^F[0-9]/.test(code)){
   c.strokeStyle=c.fillStyle=raycast.accent
   if(code==='F3'){
    c.lineWidth=4;c.beginPath();c.roundRect(-18,-50,36,36,8);c.stroke()
    for(const x of [-6.5,6.5])for(const y of [-38.5,-25.5]){c.beginPath();c.roundRect(x-3.5,y-3.5,7,7,2);c.fill()}
   }else if(code==='F8')line([[-10,-46],[13,-32],[-10,-18],[-10,-46]])
   else symbol(+code.slice(1))
   text(code,0,33,32,510)
  }else if(shift){text(shift,0,-31,34,510);text(label,0,30,35,510)}
  else if(k.letter)text(label,0,0,47,560)
  else if(code!=='Knob'){
   if(code.startsWith('Shift')){
    c.strokeStyle='#ffffff17'
    for(let x=-W/2-H;x<W/2;x+=17)line([[x,-H/2],[x+H,H/2]],2.5)
   }
   if('letterSpacing' in c)c.letterSpacing='1.7px'
   text(label,0,0,label.length>4?28:30,560)
  }
  return canvas
 }
 if(id>2){
  const a=k.brand!
  const gamer=['w60','woot','k70','g515','apex','rv3','razer','x60','gpro'].includes(a)
  const left=['hh','dragon','akko','mk','q5','k65','mon','sf'].includes(a)
  const align=left?'left':'center',x=left?-W/2+48:0,y=left?-26:gamer?-18:0
  if(code==='Knob')return canvas
  if(code.startsWith('Arrow')){
   c.rotate(turns[code]*Math.PI/2)
   line([[-25,0],[23,0],[5,-17]],4.8);line([[23,0],[5,17]],4.8)
  }else if(code.startsWith('Emoji')){
   arc(0,0,33)
   if(code==='Emoji2'){line([[-13,-10],[-3,-4],[-13,0]]);line([[13,-10],[3,-4],[13,0]])}
   else for(const x of [-12,12])line([[x,-12],[x,-5]],5)
   if(code==='Emoji1')arc(0,12,6)
   else if(code==='Emoji4')line([[-11,11],[11,11]])
   else arc(0,2,17,.35,2.8)
  }else if(a==='dragon'&&code==='Space'){
   c.strokeStyle='#23697c';c.lineWidth=3
   for(let j=0;j<3;j++)for(let i=-5;i<=5;i++)for(let r=9;r<=56;r+=10){
    c.beginPath();c.arc(i*112+(j%2)*56,j*45, r,Math.PI,2*Math.PI);c.stroke()
   }
  }else if(a==='k65'&&code==='Space'){
   c.strokeStyle='#8d92a2'
   for(let j=0;j<18;j++)line([[W/2-255+j*10,61],[W/2-203+j*10,-61]],3)
  }else if(code==='Space'&&a==='pop')text('logi',0,0,41,650)
  else if(shift){text(shift,x,-28,35,540,ink,align);text(label,x,27,36,550,ink,align)}
  else if(label==='Win'){
   for(let i=0;i<4;i++)c.fillRect(-19+(i%2)*21,-19+Math.floor(i/2)*21,17,17)
  }else if(k.letter||code.startsWith('Numpad'))text(label,x,y,label.length>1?28:a==='pop'?41:43,560,ink,align)
  else if(code==='Backspace'&&gamer){line([[26,0],[-25,0],[-8,-15]]);line([[-25,0],[-8,15]])}
  else if(code!=='Space')text(label,k.w>1.4?x:0,y*.45,label.length>3?27:31,560,ink,k.w>1.4?align:'center')
  return canvas
 }
 if(n&&['Escape','Delete'].includes(code)){c.fillStyle='#00000020';c.beginPath();c.arc(0,0,38,0,7);c.fill()}
 else if(code.startsWith('Arrow')){
  c.rotate(turns[code]*Math.PI/2)
  line([[-8,-14],[6,0],[-8,14]],n?6:5)
 }else if(duck){
  const x=-W/2+43,y=-H/2+55
  if(k.letter){text(label,x,y,38,520,ink,'left');text(label.toLowerCase(),-x,-y,37,510,gold,'right')}
  else if(shift){text(shift,x,y,35,530,ink,'left');text(label,x,-y,35,530,ink,'left')}
  else if(label==='⊞'){c.fillStyle=gold;for(let i=0;i<4;i++)c.fillRect(-17+(i%2)*19,-17+Math.floor(i/2)*19,15,15)}
  else if(code.startsWith('Numpad'))text(label,0,0,label.length>1?30:39,530)
  else text(label,k.w>1.4?x:0,0,28,570,gold,k.w>1.4?'left':'center')
 }else if(/^F[0-9]/.test(code)){
  symbol(+code.slice(1));text(code,0,33,32,510)
 }else if(code==='Light'){
  arc(0,-2,15);line([[-6,18],[6,18]]);line([[-4,24],[4,24]])
  for(let i=-2;i<=2;i++){c.save();c.rotate(i*.65);line([[0,-23],[0,-29]]);c.restore()}
 }else if(code==='PrintScreen'&&keychron){
  line([[-20,-11],[11,-11],[11,20]]);line([[-11,-20],[-11,11],[20,11]]);line([[-17,17],[17,-17]])
 }else if(shift){
  text(shift,0,-31,n?37:36,510)
  text(label,0,30,n?39:37,510)
  if(keychron&&/^Digit[1-3]$/.test(code))line([[35,19],[51,35],[43,43],[43,16],[51,24],[35,40]],2.5)
 }else if(k.letter)text(label,0,0,n?47:42,n?550:490)
 else if(label==='⌘'){
  c.lineWidth=4.3;c.beginPath();c.roundRect(-13,-13,26,26,1);c.stroke()
  for(let x of [-21,21])for(let y of [-21,21])arc(x,y,9)
 }else{
  if(n&&'letterSpacing' in c)c.letterSpacing='1.7px'
  text(label,0,0,n?(label.length>4?28:30):label.length>6?33:35,n?610:540)
 }
 return canvas
}
