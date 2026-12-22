// Detect separate transients against a rolling noise floor. Work with mono
// channel data from the local file. The original never leaves the device.
export function sliceRecording(input:Float32Array,rate:number){
 const bin=Math.max(1,Math.round(rate*.002))
 const count=Math.floor(input.length/bin)
 const energy=new Float32Array(count)
 let peak=0
 for(let i=0;i<count;i++){
  let x=0
  for(let j=i*bin;j<(i+1)*bin;j++)x+=input[j]*input[j]
  energy[i]=Math.sqrt(x/bin)
  peak=Math.max(peak,energy[i])
 }
 if(peak<.0002)throw Error('Recording too quiet. Try a louder one.')
 const floor=energy.slice().sort()[Math.floor(count*.35)]
 const hits:{index:number,value:number}[]=[]
 for(let i=0;i<count-6;i++){
  let pre=0
  for(let j=Math.max(0,i-7);j<i;j++)pre+=energy[j]/7
  if(energy[i]<Math.max(floor*2.1,peak*.035,pre*2))continue
  let best=i
  for(let j=i+1;j<Math.min(i+12,count);j++)if(energy[j]>energy[best])best=j
  if(!hits.length||i-hits.at(-1)!.index>29)hits.push({index:i,value:energy[best]})
  i=best+12
 }
 if(!hits.length)throw Error('No clear keystrokes found. Try another recording.')
 const step=Math.round(rate/10)
 const out=new Float32Array(step*16)
 const sorted=hits.sort((a,b)=>b.value-a.value)
 const ranks=[.22,.34,.4,.14,.19,.28,.46,.55,.72,.61,.82,.64,.1,.13,0,.06]
 for(const [j,q] of ranks.entries()){
  const t=sorted[Math.floor(q*hits.length)].index
  const offset=Math.max(0,(t-2)*bin),length=Math.min(Math.round(rate*(j>=8&&j<12?.043:.058)),input.length-offset)
  let amp=0
  for(let k=0;k<length;k++){
   const a=input[offset+k]*Math.min(1,k/(.001*rate),((length-k)/(.44*length))**2)
   out[j*step+k]=a;amp=Math.max(Math.abs(a),amp)
  }
  for(let k=0;k<length;k++)out[j*step+k]*=.78/Math.max(amp,.001)
 }
 return {data:out,count:hits.length}
}
