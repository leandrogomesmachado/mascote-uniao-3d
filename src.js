import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {createMascot,createBall} from './src/mascot.js';
import {createField} from './src/field.js';
import {DURATION,CONTACT,GOAL,applyMotion,createClip} from './src/motion.js';

const $=id=>document.getElementById(id);
const view=$('viewer'),status=$('status');
const scene=new T.Scene();
scene.background=new T.Color(0x213b6b);
scene.fog=new T.FogExp2(0x718599,.014);
const camera=new T.PerspectiveCamera(42,1,.1,130);
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.65));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
view.appendChild(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);
controls.enableDamping=true;controls.minDistance=2.8;controls.maxDistance=40;controls.maxPolarAngle=Math.PI*.49;
const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
const environment=pmrem.fromScene(room,.035);scene.environment=environment.texture;scene.environmentIntensity=.85;room.dispose();pmrem.dispose();
scene.add(new T.HemisphereLight(0xdbeaff,0x777b46,2.05));
const key=new T.DirectionalLight(0xfff1db,3.0);key.position.set(4,9,12);key.target.position.set(0,1,8);
key.castShadow=true;key.shadow.mapSize.set(2048,2048);
Object.assign(key.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:.5,far:35});
key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.025;key.shadow.bias=-.00015;scene.add(key,key.target);
const rim=new T.DirectionalLight(0xffbd80,2.0);rim.position.set(-7,5,-4);scene.add(rim);
const fill=new T.DirectionalLight(0x9ecbff,1.4);fill.position.set(-5,4,9);scene.add(fill);

createField(scene);
const actors=new T.Group();actors.name='Uniao_Society_V3';scene.add(actors);
const mascot=createMascot(actors),ball=createBall(actors);
let triangles=0,skinned=0;
mascot.root.traverse(o=>{
  if(o.isMesh)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
  if(o.isSkinnedMesh)skinned++;
});
$('geometry').textContent=Math.round(triangles).toLocaleString('pt-BR')+' triângulos · '+skinned+' malhas com skinning';
let t=0,playing=true,automatic=true,last,loop=true,hold=0;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if(reduced)playing=false;
$('timeline').max=String(DURATION);
const desiredCamera=new T.Vector3(),desiredTarget=new T.Vector3(),front=new T.Vector3(),side=new T.Vector3(),targetSide=new T.Vector3();
const ease=x=>{x=T.MathUtils.clamp(x,0,1);return x*x*(3-2*x);};
function cinematic(snap=false){
  const z=mascot.root.position.z,y=mascot.root.position.y;
  const portrait=Math.max(1,.9/camera.aspect);
  front.set(3.55*portrait,2.65, z+6.2*portrait);
  desiredTarget.set(0,1.95+y*.4,z+.35);
  const wide=ease((t-1.95)/.56)*(1-ease((t-3.65)/.65));
  side.set(11.7*portrait,4.05,12.3);
  targetSide.set(0,1.35,12);
  desiredCamera.copy(front).lerp(side,wide);desiredTarget.lerp(targetSide,wide);
  const celebrate=ease((t-3.95)/.78);
  side.set(3.35*portrait,1.85,z+5.7*portrait);
  targetSide.set(0,1.62,z+.15);
  desiredCamera.lerp(side,celebrate);desiredTarget.lerp(targetSide,celebrate);
  if(snap){camera.position.copy(desiredCamera);controls.target.copy(desiredTarget);}
  else{camera.position.lerp(desiredCamera,.085);controls.target.lerp(desiredTarget,.085);}
}
function resize(){
  const w=view.clientWidth,h=Math.max(1,view.clientHeight);
  renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();
  if(automatic)cinematic(true);
}
function stage(){
  if(t<.48)return 'Preparação';
  if(t<2.39)return 'Corrida';
  if(t<CONTACT)return 'Preparando o chute';
  if(t<GOAL)return 'Chute!';
  if(t<4.12)return 'GOL!';
  return 'Comemoração';
}
function sync(){
  $('timeline').value=String(t);$('time').textContent=t.toFixed(2)+' / '+DURATION.toFixed(1)+' s';
  $('stage').textContent=stage();$('score').textContent=t>=GOAL?'1':'0';
  $('play').textContent=playing?'Pausar':'Reproduzir';$('camera').textContent=automatic?'Câmera livre':'Câmera cinematográfica';
}
function seek(n,snap=true){
  t=T.MathUtils.clamp(n,0,DURATION);hold=0;applyMotion(mascot,ball,t);
  if(automatic&&snap)cinematic(true);
  sync();
}
$('play').onclick=()=>{if(!playing&&t>=DURATION)seek(0);playing=!playing;sync();};
$('restart').onclick=()=>{automatic=true;playing=true;seek(0);};
$('hero').onclick=()=>{playing=false;automatic=true;seek(5.65);};
$('kick').onclick=()=>{playing=false;automatic=true;seek(CONTACT+.10);};
$('timeline').oninput=event=>{playing=false;seek(Number(event.target.value));};
$('camera').onclick=()=>{automatic=!automatic;if(automatic)cinematic(true);sync();};
$('loop').onchange=event=>{loop=event.target.checked;};
controls.addEventListener('start',()=>{automatic=false;sync();});
$('quality').onchange=event=>{
  const high=event.target.value==='high';
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,high?2:1));
  key.shadow.mapSize.set(high?2048:1024,high?2048:1024);
  key.shadow.map?.dispose();key.shadow.map=null;
  resize();
};
$('export').onclick=async()=>{
  const button=$('export');button.disabled=true;const wasPlaying=playing;playing=false;sync();
  status.textContent='Gerando GLB com esqueleto, materiais e animação…';
  try{
    const clip=createClip(mascot,ball,t);
    const bytes=await new GLTFExporter().parseAsync(actors,{binary:true,animations:[clip],onlyVisible:true,maxTextureSize:1024});
    if(!(bytes instanceof ArrayBuffer))throw new Error('Exportação não binária');
    const url=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
    const link=document.createElement('a');link.href=url;link.download='mascote_uniao_v3.glb';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),15000);
    status.textContent='GLB exportado: personagem, bola e animação de 8,4 s.';
  }catch(err){console.error(err);status.textContent='Não foi possível exportar o GLB: '+err.message;}
  finally{button.disabled=false;playing=wasPlaying;sync();}
};
window.addEventListener('resize',resize);
seek(0);resize();status.textContent='Modelo gerado localmente · não precisa baixar um GLB separado.';
renderer.setAnimationLoop(now=>{
  const dt=last===undefined?0:Math.min(.05,(now-last)/1000);last=now;
  if(playing){
    if(t<DURATION){t=Math.min(DURATION,t+dt*Number($('speed').value));applyMotion(mascot,ball,t);sync();}
    else if(loop){hold+=dt;if(hold>.65){seek(0,false);}}
    else{playing=false;sync();}
  }
  if(automatic)cinematic();
  controls.update();renderer.render(scene,camera);
});
