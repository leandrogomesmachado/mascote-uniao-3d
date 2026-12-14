import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const viewer = document.querySelector('#viewer');
const status = document.querySelector('#status');
const restart = document.querySelector('#restart');
const pause = document.querySelector('#pause');
const speed = document.querySelector('#speed');
const pose = document.querySelector('#pose');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe8eeeb);
scene.fog = new THREE.Fog(0xe8eeeb, 22, 60);
const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 100);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
viewer.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 2;
controls.maxDistance = 35;
controls.maxPolarAngle = Math.PI / 2 - 0.02;

const pmrem = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
const env = pmrem.fromScene(room, 0.04);
scene.environment = env.texture;
room.dispose();
pmrem.dispose();
scene.add(new THREE.HemisphereLight(0xffffff, 0xb7b9b1, 1.7));
const fill = new THREE.DirectionalLight(0xffffff, 1.05);
fill.position.set(-4, 4, 5);
scene.add(fill);
const sun = new THREE.DirectionalLight(0xfff4dc, 2.6);
sun.position.set(5, 9, 5);
sun.target.position.set(0, 0, 2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.5, far: 30 });
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias = 0.025;
scene.add(sun, sun.target);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x397747, roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.025;
ground.receiveShadow = true;
scene.add(ground);
const lineMat = new THREE.MeshBasicMaterial({ color: 0xe2f0d8 });
function line(w, h, x, z) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lineMat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, -0.018, z);
  scene.add(mesh);
}
line(0.05, 22, -4.5, 2);
line(0.05, 22, 4.5, 2);
line(9, 0.05, 0, -2.5);
line(9, 0.05, 0, 8.5);

function setCamera(wide) {
  const portraitFactor = Math.max(1, 0.85 / camera.aspect);
  const target = wide ? new THREE.Vector3(0, 1.25, 2.8) : new THREE.Vector3(0, 1.68, 0.36);
  const offset = wide ? new THREE.Vector3(8.5, 4.5, 7.8) : new THREE.Vector3(-1.8, 1.3, 6.1);
  controls.target.copy(target);
  camera.position.copy(target).addScaledVector(offset, portraitFactor);
  controls.update();
}
let currentWide = false;
document.querySelector('#front').onclick = () => { currentWide = false; setCamera(false); };
document.querySelector('#wide').onclick = () => { currentWide = true; setCamera(true); };
function resize() {
  const { clientWidth: w, clientHeight: h } = viewer;
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener('resize', () => { resize(); setCamera(currentWide); });
resize();
setCamera(false);

let mixer;
let action;
let model;
let loadSequence = 0;
const loader = new GLTFLoader();

function disposeModel(root) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  root.traverse(obj => {
    if (obj.geometry) geometries.add(obj.geometry);
    if (obj.material) {
      for (const material of [].concat(obj.material)) {
        materials.add(material);
        for (const value of Object.values(material)) {
          if (value?.isTexture) textures.add(value);
        }
      }
    }
  });
  for (const item of geometries) item.dispose();
  for (const item of materials) item.dispose();
  for (const item of textures) item.dispose();
}

function installModel(gltf) {
  if (model) {
    mixer?.stopAllAction();
    mixer?.uncacheRoot(model);
    scene.remove(model);
    disposeModel(model);
  }
  model = gltf.scene;
  scene.add(model);
  model.traverse(obj => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
  });
  mixer = action = undefined;
  restart.disabled = pause.disabled = pose.disabled = speed.disabled = true;
  pause.textContent = 'Pausar';
  if (!gltf.animations.length) {
    status.textContent = 'Modelo carregado, sem animações.';
    return;
  }
  const clip = gltf.animations[0];
  mixer = new THREE.AnimationMixer(model);
  mixer.timeScale = Number(speed.value);
  action = mixer.clipAction(clip);
  action.setLoop(THREE.LoopRepeat, Infinity).play();
  status.textContent = 'Animação: ' + clip.name + ' (' + clip.duration.toFixed(1) + ' s) · Repetição automática';
  restart.disabled = pause.disabled = speed.disabled = pose.disabled = false;
}

async function loadModel(url) {
  const sequence = ++loadSequence;
  status.textContent = 'Carregando modelo…';
  try {
    const gltf = await loader.loadAsync(url);
    if (sequence !== loadSequence) {
      disposeModel(gltf.scene);
      return;
    }
    installModel(gltf);
  } catch (error) {
    if (sequence !== loadSequence) return;
    status.textContent = 'Modelo não encontrado ou inválido. Selecione o arquivo GLB.';
    console.error(error);
  }
}
loadModel(import.meta.env.BASE_URL + 'models/mascote_uniao_chute.glb');
document.querySelector('#modelFile').onchange = async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  try {
    await loadModel(url);
  } finally {
    URL.revokeObjectURL(url);
    event.target.value = '';
  }
};

restart.onclick = () => {
  if (!action) return;
  action.reset().play();
  pause.textContent = 'Pausar';
};
pose.onclick = () => {
  if (!action) return;
  action.reset().play();
  mixer.update(0);
  action.paused = true;
  pause.textContent = 'Continuar';
};
pause.onclick = () => {
  if (!action) return;
  action.paused = !action.paused;
  pause.textContent = action.paused ? 'Continuar' : 'Pausar';
};
speed.onchange = () => { if (mixer) mixer.timeScale = Number(speed.value); };

let previous;
renderer.setAnimationLoop(now => {
  const delta = previous === undefined ? 0 : Math.min((now - previous) / 1000, 0.1);
  previous = now;
  mixer?.update(delta);
  controls.update();
  renderer.render(scene, camera);
});
