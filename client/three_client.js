import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { OrbitControls } from 'https://unpkg.com/three@0.160.0/examples/jsm/controls/OrbitControls.js';
const container = document.getElementById('canvasArea');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true });
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.setPixelRatio(window.devicePixelRatio);
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enablePan = false; controls.enableRotate = false; controls.enableZoom = false;

camera.position.set(0, 40, 60);
scene.add(new THREE.AmbientLight(0xffffff, 0.8));
const dir = new THREE.DirectionalLight(0xffffff, 0.6);
dir.position.set(10,20,10); scene.add(dir);

// Board plane with subtle texture-like material
const boardGeo = new THREE.PlaneGeometry(80,80,1,1);
const boardMat = new THREE.MeshStandardMaterial({color:0x2a1f1b,roughness:0.7,metalness:0.1});
const board = new THREE.Mesh(boardGeo, boardMat); board.rotation.x = -Math.PI/2; scene.add(board);

// create perimeter tiles as raised boxes
const tileGroup = new THREE.Group();
const tileW = 10, tileH=2;
for(let i=0;i<28;i++){
  const angle = (i/28)*Math.PI*2;
  // place around circle-ish
  const x = Math.cos(angle) * 32;
  const z = Math.sin(angle) * 32;
  const geom = new THREE.BoxGeometry(tileW, 1, 6);
  const mat = new THREE.MeshStandardMaterial({color: i%2===0?0x6b3a2f:0x8a5a49});
  const m = new THREE.Mesh(geom, mat);
  m.position.set(x, 0.6, z);
  m.lookAt(0,0,0);
  tileGroup.add(m);
}
scene.add(tileGroup);

// create tokens (simple metallic spheres with small emblem)
const tokens = [];
const tokenColors = [0xb76e4a,0x6ab0c9];
for(let i=0;i<2;i++){
  const g = new THREE.SphereGeometry(2.2,32,32);
  const m = new THREE.MeshStandardMaterial({color: tokenColors[i], metalness:0.6, roughness:0.3});
  const mesh = new THREE.Mesh(g,m);
  mesh.position.set(-8 + i*4, 3, 0);
  scene.add(mesh); tokens.push(mesh);
}

// dice (box with face textures via canvas)
function makeDiceTexture(faceText){
  const size=256; const cnv = document.createElement('canvas'); cnv.width=cnv.height=size;
  const ctx = cnv.getContext('2d');
  ctx.fillStyle='#fff'; ctx.fillRect(0,0,size,size);
  ctx.fillStyle='#111'; ctx.font='bold 140px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(faceText, size/2, size/2+10);
  const tex = new THREE.CanvasTexture(cnv); return tex;
}
const diceGeom = new THREE.BoxGeometry(3.5,3.5,3.5);
const materials = [
  new THREE.MeshStandardMaterial({map:makeDiceTexture('1')}),
  new THREE.MeshStandardMaterial({map:makeDiceTexture('2')}),
  new THREE.MeshStandardMaterial({map:makeDiceTexture('3')}),
  new THREE.MeshStandardMaterial({map:makeDiceTexture('4')}),
  new THREE.MeshStandardMaterial({map:makeDiceTexture('5')}),
  new THREE.MeshStandardMaterial({map:makeDiceTexture('6')}),
];
const dice = new THREE.Mesh(diceGeom, materials);
dice.position.set(12,6,0); scene.add(dice);

// basic animation loop
let last = performance.now();
function animate(t){
  requestAnimationFrame(animate);
  const now = performance.now();
  const dt = now - last; last = now;
  // subtle board shimmer
  board.rotation.z += 0.0002 * dt;
  // tokens idle bob
  tokens.forEach((tk, idx)=>{
    tk.position.y = 3 + Math.sin(t*0.001 + idx)*0.6;
    tk.rotation.y += 0.002 * dt;
  });
  renderer.render(scene, camera);
}
animate();

// Resize handling
window.addEventListener('resize', ()=>{
  renderer.setSize(container.clientWidth, container.clientHeight);
  camera.aspect = container.clientWidth / container.clientHeight; camera.updateProjectionMatrix();
});

// Simple dice roll animation driven by server-decided value (here simulated)
document.getElementById('rollBtn').addEventListener('click', ()=>{
  // simulate server roll
  const final = Math.floor(Math.random()*6)+1;
  document.getElementById('diceVal').textContent = final;
  // animate dice spin
  const dur = 900;
  const start = performance.now();
  const startRot = dice.rotation.clone ? dice.rotation.clone() : {x:dice.rotation.x,y:dice.rotation.y,z:dice.rotation.z};
  const target = {x: Math.random()*10 + final, y: Math.random()*10, z: Math.random()*6};
  const iv = setInterval(()=>{
    const now = performance.now(); const p = Math.min(1, (now - start)/dur);
    dice.rotation.x = startRot.x + (target.x - startRot.x)*p*1.2;
    dice.rotation.y = startRot.y + (target.y - startRot.y)*p*1.2;
    dice.rotation.z = startRot.z + (target.z - startRot.z)*p*1.2;
    if(p>=1) clearInterval(iv);
  },16);
});

// Demo: make tokens move around perimeter in loop
let step = 0;
setInterval(()=>{
  step++;
  const angleA = (step%28)/28 * Math.PI*2;
  const angleB = ((step+7)%28)/28 * Math.PI*2;
  tokens[0].position.x = Math.cos(angleA)*32; tokens[0].position.z = Math.sin(angleA)*32;
  tokens[1].position.x = Math.cos(angleB)*32; tokens[1].position.z = Math.sin(angleB)*32;
}, 600);
