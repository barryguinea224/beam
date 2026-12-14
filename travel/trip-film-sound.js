// Original Foley for a 20-second film. No samples, permissions or network.
// A deterministic score allows scrubbing, replay and recording the same take.
(function(root){
 "use strict";
 const rate=24000;
 const smooth=v=>v<0?0:v>1?1:v*v*(3-2*v);
 const TAU=2*Math.PI;
 function score(mode,{cues=[],snap},duration){
  if(mode!=="coast"&&mode!=="clicks")return null;
  const size=Math.round(duration*rate/1000);
  const left=new Float32Array(size),right=new Float32Array(size);
  let seed=197704;
  function noise(){
   seed=(Math.imul(1664525,seed)+1013904223)>>>0;
   return seed/2147483648-1;
  }
  // A breaking lip, a slower wash and the quieter retreat of the foam.
  // Two independent beaches overlap, delayed differently at each ear.
  function surf(channel,side){
   const breakers=[[-1.82,1.2,0],[.92,.95,.16],[4.63,.66,-.29],[6.84,.6,.09],
    [10.4,.8,-.22],[14.95,.74,.13],[17.82,1.12,-.15]];
   let bass=0,sub=0,body=0,air=0,wind=0,spray=0,ripple=0;
   // Update the wave envelopes 100 times a second, not at sample rate.
   let near=0,wash=0,impact=0;
   for(let i=0;i<size;i++){
    const t=i/rate;
    if(i%240===0){
     near=.09;wash=.18;impact=.06;
     for(const b of breakers){
      const d=t-b[0]-side*b[2];
      if(d<-.9||d>5.4)continue;
      const a=b[1]*(1+side*b[2]*.68);
      near+=a*smooth((d+.15)/.54)*smooth((3.35-d)/2.96);
      wash+=a*smooth((d+.34)/1.1)*smooth((5.4-d)/4.8);
      impact+=a*smooth((d+.9)/1.1)*smooth((1.73-d)/1.65);
     }
    }
    const white=noise();
    wind+=(white-wind)*.007;
    bass+=(white-bass)*.039;
    sub+=(bass-sub)*.011;
    body+=(white-body)*.135;
    air+=(white-air)*.58;
    ripple+=.0015*(noise()-ripple);
    spray+=(noise()-spray)*.00033;
    const rush=.63*(bass-sub)*impact+.17*body*wash;
    const hiss=(air-body)*(.05+.48*spray)*near*(1+4*ripple);
    channel[i]=(.18*wind+rush+hiss)*.81*smooth(t/.48)*smooth((duration/1000-t)/1.24);
   }
  }
  function shutter(ms,level){
   // Mechanical release, two curtain stops and damped housing resonance.
   const at=Math.round(ms*rate/1000);
   for(const [delay,gain,freq,decay] of [[-.027,.21,3400,88],[0,.78,1080,54],
    [.012,.32,2400,132],[.076,.63,1620,68],[.095,.26,650,47],[.128,.14,3020,115]]){
    const start=at+Math.round(delay*rate);
    let low=0;
    for(let j=0;j<rate*.19;j++){
     const t=j/rate,i=start+j;
     const raw=noise();
     low+=(raw-low)*.32;
     const transient=(raw-low)*.42+low*.59+Math.sin(freq*TAU*t)*.19+Math.sin(213*TAU*t)*.29;
     const x=level*gain*transient*Math.exp(-t*decay);
     if(i>=0&&i<size)left[i]+=x;
     if(i>=0&&i+3<size)right[i+3]+=x*.88;
    }
   }
  }
  if(mode==="coast"){
   surf(left,-1);surf(right,1);
   if(snap!=null)shutter(snap,.74);
  }else for(const cue of cues)shutter(cue,.87);
  return [left,right];
 }
 const Context=root?.AudioContext||root?.webkitAudioContext;
 const available=!!Context?.prototype?.createMediaStreamDestination;
 function open(mode,renderer,duration){
  const context=new Context();
  let source=null,sink=null,closed=false;
  function stop(){
   if(!source)return;
   try{source.stop()}catch{}
   source.disconnect();source=null;
  }
  function close(){
   if(closed)return;
   closed=true;stop();
   sink?.stream.getTracks().forEach(track=>{if(track.readyState!=='ended')track.stop()});
   context.close().catch(()=>{});
  }
  try{
   const channels=score(mode,renderer,duration);
   const buffer=context.createBuffer(2,channels[0].length,rate);
   channels.forEach((v,i)=>buffer.getChannelData(i).set(v));
   function start(ms,capture){
    stop();
    source=context.createBufferSource();source.buffer=buffer;
    source.connect(capture?sink:context.destination);
    source.start(0,ms/1000);
   }
   return {
    start,stop,close,
    capture(){
     sink=context.createMediaStreamDestination();
     return sink.stream.getAudioTracks()[0];
    },
    async resume(){
     let timeout;
     try{
      await Promise.race([context.resume(),new Promise((_,fail)=>{
       timeout=root.setTimeout(()=>fail(Error("Son indisponible")),2200);
      })]);
      if(closed||context.state!=="running")throw Error("Son indisponible");
     }finally{root.clearTimeout(timeout)}
    }
   };
  }catch(error){close();throw error}
 }
 const api=Object.freeze({open,available,score,rate});
 if(root)root.BEAM_FILM_SOUND=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
