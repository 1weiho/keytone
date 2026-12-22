import type {Bank,Board,KeyDef,Layout,RowItem} from './types.ts'
import {models,sounds,populate,finish} from './collection.ts'
import {raycast,dress} from './raycast.ts'
export const boards:Board[] = [
 {id:'air75',chassis:'air75',tech:'Mechanical',brand:'NuPhy',name:'Air75 V3',color:'Nova White',size:'75%',width:318.9,depth:128.9,angle:4,travel:3.5,capHeight:6.4,deck:8.8,banks:['red','brown','blush'],accent:'#17d6b6',link:'https://nuphy.com/products/nuphy-air75-v3'},
 {id:'k3max',tech:'Mechanical',brand:'Keychron',name:'K3 Max',color:'Space Gray',size:'75%',width:306,depth:116,angle:2.5,travel:3,capHeight:6.8,deck:7.6,banks:['k3'],accent:'#ff7631',link:'https://www.keychron.com.tw/collections/slim-keyboards-collections/products/keychron-k3-max-qmk-via-wireless-custom-mechanical-keyboard'},
 {id:'one3pro',tech:'Mechanical',brand:'Ducky',name:'One 3 Pro',color:'Nazca Line',size:'60%',width:310,depth:110,angle:5,travel:3.7,capHeight:11.8,deck:16.4,banks:['ducky'],accent:'#f5af45',link:'https://ducky.global/zh-hant/products/one-3-pro'}
]
export const banks:Record<string,Bank>={
 red:['Red nano','Linear red','#ef594a','NuPhy audio demo','https://jp.nuphy.com/products/nuphy-air75-v3'],
 brown:['Brown nano','Tactile brown','#975b35','NuPhy audio demo','https://jp.nuphy.com/products/nuphy-air75-v3'],
 blush:['Blush nano','Silent','#eeb2c6','NuPhy audio demo','https://jp.nuphy.com/products/nuphy-air75-v3'],
 k3:['Gateron LP 2.0 Red','Low-profile red','#ed4837','ComputerBase · K3 Max','https://www.computerbase.de/artikel/tastaturen/keychron-k3-max-test.91083/'],
 ducky:['MX Silent Red','Silent red','#f38289','ComputerBase · One 3 SF','https://www.computerbase.de/artikel/tastaturen/ducky-one-3-sf-test.80641/seite-2'],
 raycast:['Nano Blush','Silent linear','#e58d86','Raycast switch preview',raycast.link]
}
boards.push(...models,{...boards[0],...raycast});Object.assign(banks,sounds)
const punctuation:Record<string,string>={Backquote:'~`',Minus:'_-',Equal:'+=',BracketLeft:'{[',BracketRight:'}]',Backslash:'|\\',Semicolon:':;',Quote:'"\'',Comma:'<,',Period:'>.',Slash:'?/'}
const keys:Record<string,string>={Escape:'ESC',Backspace:'BACKSPACE',Tab:'TAB',CapsLock:'CAPS',Enter:'ENTER',ShiftLeft:'SHIFT',ShiftRight:'SHIFT',ControlLeft:'CTRL',ControlRight:'CTRL',AltLeft:'OPT',AltRight:'OPT',MetaLeft:'CMD',MetaRight:'CMD',Fn:'FN',Space:'',PageUp:'PGUP',PageDown:'PGDN',Home:'HOME',End:'END',PrintScreen:'PRTSC',Delete:'DEL',Insert:'INS',ScrollLock:'ScrLk',Pause:'Pause',NumLock:'Num',NumpadDivide:'/',NumpadMultiply:'×',NumpadSubtract:'−',NumpadAdd:'+',NumpadEnter:'Enter',NumpadDecimal:'.',Light:'Light',Knob:'Volume',ArrowLeft:'‹',ArrowRight:'›',ArrowUp:'⌃',ArrowDown:'⌄',AudioVolumeMute:'Mute',AudioVolumeDown:'Vol−',AudioVolumeUp:'Vol+',Calculator:'Calc'}
const duckKeys:Record<string,string>={ESC:'Esc',BACKSPACE:'← Backspace',TAB:'Tab',CAPS:'Caps Lock',ENTER:'↵ Enter',SHIFT:'⇧ Shift',CTRL:'Control',OPT:'Alt',CMD:'⊞',FN:'Fn',PGUP:'PgUp',PGDN:'PgDn',HOME:'Home',END:'End',DEL:'Delete',INS:'Insert',PRTSC:'PrtSc'}
const nums:RowItem[]=['Backquote',...Array.from('1234567890',c=>'Digit'+c),'Minus','Equal',['Backspace',2]]
const letters=(s:string)=>[...s].map(c=>'Key'+c)
export function layout(idx:number,full=false):Layout{
 const duck=idx===2,big=duck&&full,mini=duck&&!big, B:Board={...boards[idx]},list:KeyDef[]=[]
 if(big)Object.assign(B,{width:450,depth:140,size:'100%'})
 const U=19, W=B.units||(big?23:mini?15:16), D=B.rows||(big?6.5:mini?5:6)
 function row(x:number,z:number,arr:RowItem[]){
  for(const item of arr){
   const [code,w=1,h=1]:[string,number?,number?]=typeof item==='string'?[item]:item
   const letter=code.startsWith('Key'),digit=code.startsWith('Digit')
   let label=keys[code]??(letter||digit||code.startsWith('Numpad')?code.slice(-1):code)
   let shift=''
   if(punctuation[code])[shift,label]=punctuation[code]
   if(digit)shift=')!@#$%^&*('[+label]
   const simple=letter||digit||!!punctuation[code]||code==='Space'||code.startsWith('Arrow')||/^Numpad[0-9]/.test(code)
   if(duck)label=duckKeys[label]||label
   if(idx===1&&!simple&&!/^F\d+$/.test(code))label=({CAPS:'caps lock',CMD:'⌘',OPT:'option'} as Record<string,string>)[label]||label.toLowerCase()
   const color=idx===0?(code==='Escape'?'#28debc':code==='Delete'?'#ffda37':'#f2f2f2'):idx===1?(code==='Escape'?'#fa6d21':(simple||/^F([1-4]|9|1[0-2])$/.test(code))?'#7a8087':'#535960'):(simple||/^F[5-8]$/.test(code)?'#384861':'#242932')
   list.push({x:U*(x+w/2-W/2),z:U*(z+h/2-D/2),w,h,code,label,shift,letter,color,row:Math.round(z+(mini?1:big&&z>0?-.5:0))})
   x+=w
  }
 }
 if(B.form){
  populate(B,row,nums,letters);finish(B,list)
  return {...B,idx,list,W:W*U,D:D*U}
 }
 if(big){
  row(0,0,['Escape'])
  for(let i=0;i<3;i++)row(2+i*4.5,0,Array.from({length:4},(_,j)=>'F'+(i*4+j+1)))
  row(15.5,0,['PrintScreen','ScrollLock','Pause'])
  row(19,0,['Calculator','AudioVolumeMute','AudioVolumeDown','AudioVolumeUp'])
  row(15.5,1.5,['Insert','Home','PageUp']);row(15.5,2.5,['Delete','End','PageDown'])
  row(16.5,4.5,['ArrowUp']);row(15.5,5.5,['ArrowLeft','ArrowDown','ArrowRight'])
  row(19,1.5,['NumLock','NumpadDivide','NumpadMultiply','NumpadSubtract'])
  for(let a=0;a<3;a++)row(19,2.5+a,[1,2,3].map(n=>'Numpad'+(6-3*a+n)))
  row(22,2.5,[['NumpadAdd',1,2]]);row(22,4.5,[['NumpadEnter',1,2]]);row(19,5.5,[['Numpad0',2],'NumpadDecimal'])
 }else if(!mini)row(0,0,['Escape',...Array.from({length:12},(_,i)=>'F'+(i+1)),'PrintScreen','Delete',B.chassis?'Knob':'Light'])
 const y=mini?0:big?1.5:1
 row(0,y,mini?['Escape',...nums.slice(1)]:nums)
 row(0,y+1,[['Tab',1.5],...letters('QWERTYUIOP'),'BracketLeft','BracketRight',['Backslash',1.5]])
 row(0,y+2,[['CapsLock',1.75],...letters('ASDFGHJKL'),'Semicolon','Quote',['Enter',2.25]])
 row(0,y+3,[['ShiftLeft',2.25],...letters('ZXCVBNM'),'Comma','Period','Slash',['ShiftRight',duck?2.75:1.75]])
 if(duck)row(0,y+4,[['ControlLeft',1.25],['MetaLeft',1.25],['AltLeft',1.25],['Space',6.25],['AltRight',1.25],['MetaRight',1.25],['Fn',1.25],['ControlRight',1.25]])
 else{
  for(let i=0;i<4;i++)row(15,1+i,[['PageUp','PageDown','Home','End'][i]])
  row(14,4,['ArrowUp'])
  row(0,5,[['ControlLeft',1.25],['AltLeft',1.25],['MetaLeft',1.25],['Space',6.25],'MetaRight','Fn','ControlRight','ArrowLeft','ArrowDown','ArrowRight'])
 }
 if(B.id==='raycast')dress(list)
 return {...B,idx,list,W:W*U,D:D*U}
}
