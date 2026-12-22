import type {AddRow,Bank,Form,KeyDef,Model,RowItem,SwitchType} from './types.ts'
import {reviews} from './sources.ts'
import {finishPlan,lineup,plans,recordings} from './lineup.ts'
export const models:Model[]=[],sounds:Record<string,Bank>={}
export const switchTypes:SwitchType[]=['Mechanical','Magnetic','Optical','Inductive','Capacitive','Scissor']
const dimensions:Record<Exclude<Form,'custom'>,[size:string,units:number,rows:number]>={
 mini:['60%',15,5],hh:['60%',15,5],small:['65%',16,5],compact:['75%',16,6],
 spaced:['75%',16.25,6.44],rog:['75%',16.25,6.32],eighty:['80%',17.6,6.42],
 tkl:['TKL',18.5,6.5],full:['100%',23,6.5],wide:['96%',20.75,6.45],mac:['96%',19.4,6.18]
}
// Color order is enclosure, alphas, modifiers, accent caps, ink, accent ink.
function add(id:string,brand:string,name:string,color:string,form:Exclude<Form,'custom'>,width:number,depth:number,palette:string,tech:number,sw:string,feel:string,tint:string,extra:Partial<Model>={}){
 const [size,units,rows]=dimensions[form]
 const [shell,alpha,mod,accent,ink,altInk]=palette.split(' ').map(s=>'#'+s)
 // Convert physical dimensions to model units on boards with tighter switch spacing.
 const mm=Math.min(1,width/(units*19+5))
 const low=!!extra.low
 const b:Model={id,brand,name,color,form,size,units,rows,widthMM:width,depthMM:depth,width:width/mm,depth:depth/mm,shell,alpha,mod,accent,ink,altInk:altInk||ink,
 tech:(['Mechanical','Magnetic','Optical','Capacitive'] as const)[tech],profile:low?'low':'high',angle:low?4:6,deck:low?8.3:15.8,travel:low?3.1:3.9,
 capHeight:low?6.8:10.7,radius:4,offset:0,banks:[id],link:reviews[id],...extra}
 if(id!=='sf')sounds[id]=[sw,feel,'#'+tint,'ComputerBase · '+name,b.link]
 models.push(b)
}
function variant(name:string,feel:string,tint:string){
 const b=models.at(-1)!,id=b.id+'1';b.banks.push(id)
 sounds[id]=[name,feel,'#'+tint,'ComputerBase · '+b.name,b.link]
}
const black='222429 292a2f 24252b 33353b f3f5fe'
const white='dbdde1 f9f9fa f1f2f5 ffffff 444851'
add('azoth','ASUS','ROG Azoth','Black','rog',325,136,'43474f 494c52 26282d 202328 f2f3fa',0,'ROG NX Red','Linear red','e7453b',{radius:5})
add('woot','Wooting','80HE','Black','eighty',346,142,black,1,'Lekker V2 60','Linear magnetic','45a7dd',{deck:16.4})
add('pop','Logitech','POP Keys','Daydream','compact',320,140,'b0a6de fbfaff e9ed75 bdf2e3 4e5265',0,'TTC Brown','Tactile brown','a5744a',{round:true,capHeight:8.9,profile:'round',radius:13,deck:13,angle:3,plate:'#507884'})
add('k2','Keychron','K2 HE','Special Edition · Black','compact',320,127,'28282a 303033 1e1e22 ff9969 e6e7e9 382d2c',1,'Gateron Nebula','Dual-rail magnetic','c285d3',{travel:3.8,deck:17.4})
add('mk','Cooler Master','MK770','Macaron','mac',381,140,'a4d6cc ffe0ab c5ede4 f6abb7 66504f',0,'Kailh Box V2 Red','Linear red','ed6051',{knob:'#ed94ad',radius:7,plate:'#a2a2ab',base:'#bcaaca'})
add('hh','HHKB','Professional HYBRID','Charcoal','hh',295,121,'36373a 3c3d41 34353a 414245 13141a',3,'Topre 45g','Tactile capacitive','85808f',{angle:5,offset:2,deck:15})
add('q5','Keychron','Q5 Max','Carbon Black','wide',408,146,'202126 faf9f6 25344a 3bbeb6 2c3344 ffffff',0,'Gateron Jupiter Red','Linear red','e74d46',{knob:'#292c33',radius:3,deck:17.5,capHeight:11.7})
add('apex','SteelSeries','Apex Pro','Black','full',437,139,black,1,'OmniPoint','Adjustable magnetic','c45e99',{deck:11.4})
add('mx','Logitech','MX Mechanical Mini','Graphite','compact',314,132,'999a9c 626366 3c3c40 343437 ededee',0,'Kailh Choc V2 Brown','Low-profile brown','a97848',{low:true,radius:6,angle:3.3,plate:'#47484a'})
add('akko','Akko','3068B Plus','Black & Gold','small',315,105,'24252a 36373b 202124 25262a f4c86c',0,'Jelly Purple','Tactile','b383cb',{angle:5,travel:4})
variant('Jelly Pink','Linear','eb9bbb')
add('dragon','Akko','MOD 007 V3 HE','Year of Dragon','spaced',333,141,'243640 16577d 1d304b 62d0db f7d594 286180',1,'Akko Astrolink','Magnetic','78b8cf',{knob:'#455360',plate:'#24313b',radius:3})
variant('Astrolink · FR4','FR4 plate','4d9fbb')
add('k70','Corsair','K70 RGB PRO','Black','full',444,166,black,0,'MX Speed Silver','Linear silver','a7adb7',{offset:12,deck:11})
variant('Speed Silver + O-ring','Damped','878b91')
add('razer','Razer','Huntsman Mini','Black','mini',294,104,black,2,'Razer Purple','Clicky optical','ad5fda',{travel:3.5,deck:12})
add('g713','Logitech','G713','White Mist','tkl',370,156,white,0,'GX Brown','Tactile brown','9b673f',{offset:9,radius:9,base:'#b7bbec',plate:'#c6c9d4'})
add('k65','Corsair','K65 PLUS Wireless','Midnight Grey','spaced',320,137,'242529 505563 313439 838994 f5f6fa',0,'MLX Red','Linear red','e94a43',{knob:'#b4b6bb'})
add('fal','ASUS','ROG Falchion RX Low Profile','White','small',306,110,white,2,'ROG RX LP Red','Low-profile linear optical','eb575b',{low:true,offset:3.6,deck:8.6,radius:3,plate:'#9d9da1',travel:2.8})
add('w60','Wooting','60HE','Black','mini',302,116,black,1,'Lekker 60','Linear magnetic','46a2cb',{angle:6,deck:14.7})
add('mon','MonsGeek','M1 V5','Black','spaced',333,144,'202226 303136 222326 333439 ffffff',0,'Akko V3 Piano Pro','Linear','424347',{knob:'#242628',angle:7,deck:17.2})
add('sf','Ducky','One 3 SF','Yellow','small',335,109,'f6ba25 ffce3f ffc534 ffc030 312c23',0,'','','',{banks:['ducky'],link:'https://www.computerbase.de/artikel/tastaturen/ducky-one-3-sf-test.80641/',radius:3,travel:3.7,plate:'#ba7d1c'})
add('cherry','CHERRY','KC 200 MX','White · Silver','full',430,122,white,0,'MX2A Silent Red','Silent red','ed898b',{deck:9,radius:2.6,angle:3.5,rows:6.25,plate:'#bfc2c5',travel:3.7})
add('rv3','Razer','Huntsman V3 Pro','Black','full',442,140,black,2,'Analog Optical Gen 2','Analog optical','65b843',{knob:'#24262b',deck:11.6})
add('g515','Logitech','G515 LIGHTSPEED TKL','Black','tkl',368,150,black,0,'GL LP Brown','Low-profile brown','956f4c',{offset:7,low:true,radius:3,angle:3,travel:3.2})
add('glorious','Glorious','GMMK 3 PRO HE','65% · Rose','small',332,124,'ba6573 fefafa fbf6f6 fbf8f8 7a666c',0,'Glorious Ultralight','Linear mechanical','94bcb6',{knob:'#ad5968',plate:'#9e4e5a',radius:6})
add('gpro','Logitech','PRO X TKL LIGHTSPEED','White','tkl',352,150,white,0,'GX Brown','Tactile brown','986643',{offset:8,plate:'#c7c8ca',radius:5})
add('v5','CHERRY XTRFY','K5V2 Compact','Transparent White','small',326,112,'dedbdb ffffff fafafb f8f8f8 696e75',0,'MX2A Red','Linear red','ea6052',{plate:'#becad9',radius:5})
add('x60','Logitech','PRO X 60 LIGHTSPEED','Black','mini',290,103,black,2,'GX Optical Tactile','Tactile optical','865849',{deck:12})
models.push(...lineup);Object.assign(sounds,recordings)
const fn=Array.from({length:12},(_,i)=>'F'+(i+1))
const ctl:RowItem[]=[['ControlLeft',1.25],['MetaLeft',1.25],['AltLeft',1.25],['Space',6.25]]
const arrows=['ArrowLeft','ArrowDown','ArrowRight']
const media=['Calculator','AudioVolumeMute','AudioVolumeDown','AudioVolumeUp']
export function populate(b:Model,row:AddRow,nums:RowItem[],letters:(s:string)=>string[]){
 const {id,form:f,units:W,rows:D}=b
 if(f==='custom'){plans[id].keys(row,D);return}
 const spec=['full','tkl'].includes(f),sixty=f==='mini'||f==='hh',short=sixty||f==='small',pad=f==='wide'||f==='mac'
 const y=D-5-(pad||f==='rog'||f==='spaced'?.15:0)
 const q=letters('QWERTYUIOP'),a=letters('ASDFGHJKL'),z=letters('ZXCVBNM')
 if(f==='hh'){
  row(0,0,['Escape',...nums.slice(1,-1),'Backslash','Backquote'])
  row(0,1,[['Tab',1.5],...q,'BracketLeft','BracketRight',['Backspace',1.5]])
  row(0,2,[['ControlLeft',1.75],...a,'Semicolon','Quote',['Enter',2.25]])
  row(0,3,[['ShiftLeft',2.25],...z,'Comma','Period','Slash',['ShiftRight',1.75],'Fn'])
  row(1.5,4,['AltLeft',['MetaLeft',1.5],['Space',6],['MetaRight',1.5],'AltRight'])
  return
 }
 const group=(start:number,gap:number)=>{row(0,0,['Escape']);for(let i=0;i<3;i++)row(start+i*(4+gap),0,fn.slice(i*4,i*4+4))}
 if(spec){
  group(2,.5)
  row(15.5,0,['PrintScreen','ScrollLock','Pause'])
  row(15.5,y,['Insert','Home','PageUp']);row(15.5,y+1,['Delete','End','PageDown'])
  row(16.5,D-2,['ArrowUp']);row(15.5,D-1,arrows)
  if(f==='full'&&id!=='apex')row(19,0,id==='rv3'?['MediaTrackPrevious','MediaPlayPause','MediaTrackNext','Knob']:id==='k70'?['MediaStop','MediaTrackPrevious','MediaPlayPause','MediaTrackNext']:media)
 }else if(f==='eighty'){
  group(1.4,.35)
  row(14.6,0,['Mode','A1','A2'])
  row(15.45,y,['Insert','PageUp']);row(15.45,y+1,['Delete','PageDown'])
  row(15.57,D-2,['ArrowUp']);row(14.57,D-1,arrows)
 }else if(f==='compact'){
  row(0,0,['Escape',...fn,'PrintScreen','Delete',id==='pop'?'Emoji0':'Insert'])
 }else if(!short){
  group(f==='mac'?1.1:1.45,f==='mac'?.1:.3)
  if(f==='spaced'||pad){
   row(f==='mac'?13.3:14.22,0,['Delete'])
   if(!pad)row(W-1,0,['Knob'])
   else if(f==='wide')row(W-4,0,['PrintScreen','ScrollLock','Pause','Knob'])
   else {row(14.35,0,['Insert']);row(W-4,0,['PageUp','PageDown']);row(W-1.5,0,['Knob'])}
  }
 }
 if(f==='full'||pad){
  const p=W-4
  row(p,y,['NumLock','NumpadDivide','NumpadMultiply','NumpadSubtract'])
  for(let n=0;n<3;n++)row(p,y+1+n,[1,2,3].map(v=>'Numpad'+(6-3*n+v)))
  row(p+3,y+1,[['NumpadAdd',1,2]]);row(p+3,y+3,[['NumpadEnter',1,2]])
  row(p+(f==='mac'?1:0),y+4,f==='mac'?['Numpad0','NumpadDecimal']: [['Numpad0',2],'NumpadDecimal'])

 }
 const regular=sixty||spec||f==='eighty'
 row(0,y,short?['Escape',...nums.slice(1)]:nums)
 row(0,y+1,[['Tab',1.5],...q,'BracketLeft','BracketRight',['Backslash',1.5]])
 row(0,y+2,[['CapsLock',1.75],...a,'Semicolon','Quote',['Enter',2.25]])
 row(0,y+3,[['ShiftLeft',2.25],...z,'Comma','Period','Slash',['ShiftRight',regular?2.75:1.75]])
 if(regular){
  row(0,D-1,f==='eighty'?[...ctl,['AltRight',1.25],['Fn',1.25],['ControlRight',1.25]]:[...ctl,['AltRight',1.25],['Fn',1.25],['ContextMenu',1.25],['ControlRight',1.25]])
 }else{
  const end=f==='mac'?W-3:pad?W-4.25:W
  const nav=f==='small'?['Delete','PageUp','PageDown','End']:id==='pop'?['Emoji1','Emoji2','Emoji3','Emoji4']:['Home','PageUp','PageDown','End']
  if(f!=='mac')for(let j=0;j<(f==='wide'||id==='k65'||id==='mon'?3:4);j++){
   if(id==='glorious'&&j===1||id==='v5'&&j===3)continue
   row(end-1,y+j,[j===0&&id==='glorious'?'Knob':nav[j]])
  }
  row(end-2,D-2,['ArrowUp'])
  row(end-3,D-1,arrows)
  row(0,D-1,[...ctl,'AltRight','Fn',...(end>=16?['ControlRight']:[])])
 }
}
const caps:Record<string,string>={ESC:'Esc',BACKSPACE:'Backspace',TAB:'Tab',CAPS:'Caps Lock',ENTER:'Enter',SHIFT:'Shift',CTRL:'Ctrl',OPT:'Alt',CMD:'Win',FN:'Fn',PGUP:'PgUp',PGDN:'PgDn',HOME:'Home',END:'End',DEL:'Del',INS:'Ins',PRTSC:'PrtSc',ContextMenu:'Menu',MediaStop:'Stop',MediaTrackNext:'Next',MediaTrackPrevious:'Prev',MediaPlayPause:'Play'}
export function finish(b:Model,list:KeyDef[]){
 if(b.form==='custom'){finishPlan(b,list);return}
 const {id,alpha,mod,accent,ink,altInk}=b
 for(const k of list){
  const c=k.code,num=c.startsWith('Numpad'),fun=/^F[0-9]/.test(c),arrow=c.startsWith('Arrow')
  const al=k.letter||k.shift||c==='Space'||num||fun&&!(+c.slice(1)>=5&&+c.slice(1)<=8)
  k.z+=b.offset
  k.row=Math.max(0,Math.min(5,Math.round(5.5+(k.z-b.offset)/19-b.rows/2-(k.h-1)*.5)))
  k.label=caps[k.label]??k.label;k.ink=ink;k.brand=id
  k.color=al?alpha:mod
  if(c==='Escape'){k.color=accent;k.ink=altInk}
  if(id==='k2'&&c==='Enter'){k.color=accent;k.ink=altInk}
  if(id==='q5'){
   if(arrow||num)k.color=alpha
   if(k.color===mod)k.ink='#edf3ff'
  }
  if(id==='hh'){
   k.label=({ControlLeft:'Control',Backspace:'Delete',MetaLeft:'◇',MetaRight:'◇'} as Record<string,string>)[c]||k.label
  }
  if(id==='pop'){
   k.color=c.startsWith('Emoji')?'#ab92d4':c==='Escape'?'#69588b':arrow||al||fun?alpha:mod
   if(c.startsWith('Emoji')||c==='Escape')k.ink='#ffffff'
   if(c==='Space')k.label='logi'
   if(c==='Backslash')k.color=mod
  }
  if(id==='mk'){
   k.color=(num&&c!=='NumpadEnter'||k.row===1||c==='Space'||fun&&al)?accent:(k.letter||k.shift)?alpha:mod
  }
  if(id==='dragon'){
   if(fun&&!al||c==='Space'||c==='Enter'||c==='Escape'){k.color=accent;k.ink=altInk}
   if(arrow)k.color=alpha
  }
  if(id==='akko'&&arrow)k.color=mod
  if(id==='mx'&&fun)k.color=mod
  if(id==='sf'&&c==='Escape')k.ink='#403722'
  if(c==='Knob')k.color=b.knob!
  k.corner=b.round||c==='Knob'?8.96:undefined
 }
}
