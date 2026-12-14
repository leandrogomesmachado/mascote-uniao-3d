import * as T from 'three';

export const DURATION=8.4;
export const CONTACT=2.55;
export const GOAL=3.65;
const ease=t=>t*t*(3-2*t);
const lerp=T.MathUtils.lerp;
const clamp=T.MathUtils.clamp;
const mix=(a,b,f)=>a.map((v,i)=>lerp(v,b[i],f));
// [rootY, rootZ, torso lean, head tilt, right hip/knee/ankle, left hip/knee/ankle,
// right shoulder X/Z, elbow X/Z, left shoulder X/Z, elbow X/Z]
const frames=[
  [0,    [.015,4.4,0,0,  0,.06,0,  0,.06,0,  -.12,.24,-.36,.07, -.12,-.24,-.36,-.07]],
  [.48,  [.03,4.4,.06,-.04, -.13,.12,0, .13,.13,0, -.35,.31,-.54,.09, .27,-.30,-.54,-.09]],
  [.83,  [.08,4.78,.10,0,  -.58,.24,.10, .44,.72,-.16, .48,.30,-.73,.04, -.58,-.32,-.65,-.04]],
  [1.16, [.09,5.26,.12,.02, .45,.78,-.17, -.59,.21,.08, -.58,.30,-.70,.04, .48,-.32,-.68,-.04]],
  [1.49, [.08,5.77,.10,-.02, -.60,.22,.08, .46,.70,-.17, .52,.32,-.73,.04, -.56,-.31,-.68,-.04]],
  [1.84, [.07,6.28,.12,0, .42,.78,-.15, -.53,.23,.06, -.55,.32,-.68,.04, .42,-.30,-.67,-.04]],
  [2.15, [.015,6.86,.10,-.04, .58,1.06,-.22, -.18,.13,.05, -.59,.68,-.64,.08, .42,-.59,-.41,-.06]],
  [2.39, [.025,7.20,.06,-.05, .59,.85,-.15, .05,.05,-.03, -.47,.95,-.53,.10, .19,-.78,-.34,-.06]],
  [2.55, [.015,7.34,-.09,.04, -.36,.05,.01, .02,.05,0, .35,1.04,-.48,.08, -.33,-.86,-.43,-.08]],
  [2.77, [.10,7.68,-.12,.05, -1.13,.18,.18, .24,.57,-.12, .25,.88,-.56,.08, -.30,-.78,-.55,-.08]],
  [3.10, [.045,8.12,.04,0, -.25,.46,-.05, -.43,.25,.06, -.34,.35,-.68,.05, .36,-.35,-.61,-.05]],
  [3.40, [.02,8.45,.03,-.03, -.12,.16,0, .02,.16,0, -.12,.50,-.78,.12, -.12,-.50,-.78,-.12]],
  [3.75, [.04,8.70,-.02,0, -.22,.22,0, -.14,.25,.05, -.28,.99,-.79,.30, -.28,-.99,-.79,-.30]],
  [4.12, [.20,9.20,-.06,.04, -.26,.72,.12, -.23,.76,.12, -.26,1.64,-.85,.61, -.26,-1.64,-.85,-.61]],
  [4.45, [-.69,9.64,-.14,.03, -.12,1.68,1.20, -.12,1.68,1.20, -.14,1.96,-.72,.67, -.14,-1.96,-.72,-.67]],
  [5.15, [-.70,10.25,-.12,.04, -.13,1.68,1.22, -.13,1.68,1.22, -.14,2.03,-.62,.75, -.14,-2.03,-.62,-.75]],
  [5.85, [-.70,10.43,-.11,-.03, -.13,1.68,1.22, -.13,1.68,1.22, -.18,2.00,-.65,.65, -.18,-2.00,-.65,-.65]],
  [6.35, [-.70,10.43,-.11,.035, -.13,1.68,1.22, -.13,1.68,1.22, -.12,2.14,-.62,.76, -.12,-2.14,-.62,-.76]],
  [6.95, [-.70,10.43,-.11,-.02, -.13,1.68,1.22, -.13,1.68,1.22, -.18,2.00,-.68,.65, -.18,-2.00,-.68,-.65]],
  [8.4,  [-.70,10.43,-.11,0, -.13,1.68,1.22, -.13,1.68,1.22, -.13,2.04,-.65,.70, -.13,-2.04,-.65,-.70]]
];
function poseAt(t){
  const a=frames.findIndex(f=>f[0]>=t);
  if(a<=0)return frames[a===0?0:frames.length-1][1];
  const [t0,p0]=frames[a-1],[t1,p1]=frames[a];
  return mix(p0,p1,ease((t-t0)/(t1-t0)));
}
export function ballAt(time){
  const t=clamp(time,0,DURATION),x=.275,z=8.45,r=.2316;
  if(t<=CONTACT)return {x,y:r,z,rotation:0};
  const f=clamp((t-CONTACT)/(GOAL-CONTACT),0,1);
  if(t<=GOAL){
    return {x:lerp(x,-.38,f),y:r+4*1.38*f*(1-f)+.43*f,z:lerp(z,16.35,f),rotation:f*24};
  }
  const k=clamp((t-GOAL)/.68,0,1);
  return {x:lerp(-.38,-.47,k),y:r+.43*(1-k)+Math.abs(Math.sin(k*Math.PI*2))*.15*(1-k),z:lerp(16.35,16.84,ease(k)),rotation:24+2*k};
}
export function applyMotion(mascot,ball,time){
  const t=clamp(time,0,DURATION),p=poseAt(t);
  const [y,z,lean,tilt,rh,rk,ra,lh,lk,la,rsx,rsz,rex,rez,lsx,lsz,lex,lez]=p;
  const {root,torso,head,arms,legs,eyes}=mascot;
  root.position.set(0,y,z);
  const celebrate=ease(clamp((t-3.55)/.9,0,1));
  root.rotation.set(0,celebrate*.30,0);
  torso.rotation.set(lean, .07*Math.sin(t*7)*(1-celebrate), .02*Math.sin(t*6)*(1-celebrate));
  head.rotation.set(-lean*.40, .08*Math.sin(t*2.7), tilt);
  // createMascot arrays are [left (-X), right (+X)].
  for(const [i,h,k,a] of [[1,rh,rk,ra],[0,lh,lk,la]]){
    legs[i].upper.rotation.set(h,0,i===0?-.035:.035);
    legs[i].lower.rotation.set(k,0,0);
    legs[i].end.rotation.set(a,0,0);
  }
  for(const [i,sx,sz,ex,ez] of [[1,rsx,rsz,rex,rez],[0,lsx,lsz,lex,lez]]){
    arms[i].upper.rotation.set(sx,0,sz);
    arms[i].lower.rotation.set(ex,0,ez);
    arms[i].end.rotation.set(0,0,0);
  }
  let blink=1;
  for(const center of [.28,1.70,3.28,5.48,7.30]){
    const d=Math.abs(t-center);
    if(d<.095)blink=Math.min(blink,.07+.93*ease(d/.095));
  }
  for(const [i,e] of eyes.entries()){
    e.eye.scale.y=blink;
    e.brow.rotation.z=(i===0?-1:1)*(.04*celebrate);
  }
  const b=ballAt(t);
  ball.position.set(b.x,b.y,b.z);
  ball.rotation.set(b.rotation, .15*b.rotation, -.04*b.rotation);
}
export function createClip(mascot,ball,currentTime=0){
  const nodes=[...mascot.animated,ball];
  const data=nodes.map(node=>({node,p:[],q:[],s:[]}));
  const times=[];
  const count=Math.ceil(DURATION*30);
  for(let i=0;i<=count;i++){
    const t=DURATION*i/count;times.push(t);applyMotion(mascot,ball,t);
    for(const {node,p,q,s} of data){
      p.push(...node.position.toArray());q.push(...node.quaternion.toArray());s.push(...node.scale.toArray());
    }
  }
  const tracks=[];
  const add=(C,name,values,stride)=>{
    if(values.every((value,i)=>Math.abs(value-values[i%stride])<1e-7))return;
    tracks.push(new C(name,times,values));
  };
  for(const {node,p,q,s} of data){
    add(T.VectorKeyframeTrack,node.name+'.position',p,3);
    add(T.QuaternionKeyframeTrack,node.name+'.quaternion',q,4);
    add(T.VectorKeyframeTrack,node.name+'.scale',s,3);
  }
  applyMotion(mascot,ball,currentTime);
  return new T.AnimationClip('Chute_e_comemoracao',DURATION,tracks);
}
