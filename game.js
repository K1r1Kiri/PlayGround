import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const host = document.querySelector('#world');
const shell = document.querySelector('.game-shell');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#b4dfeb');
scene.fog = new THREE.Fog('#b4dfeb', 35, 95);
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 180);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
host.appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight(0xdff6ff, 0x5a754f, 2.05);
scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xffe7b5, 2.8);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.left = -27; sunLight.shadow.camera.right = 27;
sunLight.shadow.camera.top = 27; sunLight.shadow.camera.bottom = -27;
sunLight.shadow.bias = -0.0004;
scene.add(sunLight); scene.add(sunLight.target);
const moonLight = new THREE.DirectionalLight(0x9ab9ff, 0.15);
moonLight.position.set(-15, 20, -8); scene.add(moonLight);
const blockGeo = new THREE.BoxGeometry(1, 1, 1);
const mats = {
  grass: new THREE.MeshLambertMaterial({ color: 0x79a95f }),
  dirt: new THREE.MeshLambertMaterial({ color: 0x9b714e }),
  stone: new THREE.MeshLambertMaterial({ color: 0x818b82 }),
  wood: new THREE.MeshLambertMaterial({ color: 0x94633f }),
  leaves: new THREE.MeshLambertMaterial({ color: 0x58875c }),
  sand: new THREE.MeshLambertMaterial({ color: 0xd4bd81 }),
  flower: new THREE.MeshLambertMaterial({ color: 0xe98f72 }),
  crystal: new THREE.MeshLambertMaterial({ color: 0x75c9bb, emissive: 0x144d49 }),
};
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const blocks = new Map();
const blockMeshes = [];
const decor = new THREE.Group(); scene.add(decor);
const random = (() => { let seed = 731; return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; })();
const keyOf = (x,y,z) => `${x},${y},${z}`;
const topByXZ = new Map();
function addBlock(x, y, z, type, harvestable = true) {
  const key = keyOf(x,y,z);
  if (blocks.has(key)) return blocks.get(key);
  const mesh = new THREE.Mesh(blockGeo, mats[type] || mats.stone);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.userData = { x, y, z, type, harvestable };
  scene.add(mesh); blocks.set(key, mesh); blockMeshes.push(mesh);
  return mesh;
}
function removeBlock(mesh) {
  const { x,y,z } = mesh.userData;
  scene.remove(mesh); blocks.delete(keyOf(x,y,z));
  const i = blockMeshes.indexOf(mesh); if (i >= 0) blockMeshes.splice(i,1);
}
function surfaceAt(x,z) { return topByXZ.get(`${x},${z}`) ?? 3; }
function heightFor(x,z) {
  const r = Math.hypot(x * 0.98, z * 1.03);
  const edge = 11.5 + Math.sin(x * .61 + z * .22) * .55 + Math.cos(z * .71 - x * .31) * .38;
  if (r > edge) return null;
  const hill = Math.max(0, 1 - r / edge);
  return Math.floor(2 + hill * 2.6 + Math.sin(x * .49) * .47 + Math.cos(z * .43) * .42 + Math.sin((x+z)*.31)*.35);
}
const heights = new Map();
for (let x=-14;x<=14;x++) for (let z=-14;z<=14;z++) {
  const h = heightFor(x,z); if (h !== null) { heights.set(`${x},${z}`,h); topByXZ.set(`${x},${z}`,h); }
}
for (const [cell,h] of heights) {
  const [x,z] = cell.split(',').map(Number), r = Math.hypot(x,z);
  const bottom = Math.max(-5, Math.floor(-5 + Math.max(0,r-3.8)*.55 + Math.sin(x*.8+z*.35)*.45));
  for (let y=bottom;y<=h;y++) {
    const top = y === h;
    const exposed = top || [[x+1,z],[x-1,z],[x,z+1],[x,z-1]].some(([nx,nz]) => (heights.get(`${nx},${nz}`) ?? -99) < y);
    if (!exposed) continue;
    const type = top ? (r > 9.2 && random() < .15 ? 'sand' : 'grass') : (y < 0 ? 'stone' : 'dirt');
    addBlock(x,y,z,type,top);
  }
}
const water = new THREE.Mesh(new THREE.PlaneGeometry(200,200), new THREE.MeshStandardMaterial({ color: 0x76bac3, roughness: .33, metalness: .08, transparent: true, opacity: .85 }));
water.rotation.x = -Math.PI/2; water.position.y = .22; water.receiveShadow = true; scene.add(water);

function addCubeDeco(x,y,z,type,scale=1, harvestable=true) {
  const mesh=addBlock(x,y,z,type,harvestable); mesh.scale.setScalar(scale); return mesh;
}
function makeTree(x,z,variant=0) {
  const ground=surfaceAt(x,z), trunkH=variant===1?4:3;
  for(let y=1;y<=trunkH;y++) addCubeDeco(x,ground+y,z,'wood',1,true);
  const crown=ground+trunkH;
  for(let dy=-1;dy<=2;dy++) for(let dx=-2;dx<=2;dx++) for(let dz=-2;dz<=2;dz++) {
    const man=Math.abs(dx)+Math.abs(dz)+Math.max(0,dy-1)*1.5;
    if(man<4.25 && !(dy===2 && Math.abs(dx)+Math.abs(dz)>1) && !(dy===-1&&Math.abs(dx)+Math.abs(dz)>2)) {
      const k=keyOf(x+dx,crown+dy,z+dz); if(!blocks.has(k)) addCubeDeco(x+dx,crown+dy,z+dz,'leaves',1,true);
    }
  }
}
for (const [x,z,v] of [[-7,-4,0],[6,-6,1],[8,2,0],[-8,4,1],[2,8,0],[-3,-9,0]]) makeTree(x,z,v);
function addProp(mesh,x,y,z,scale=1){mesh.position.set(x,y,z);mesh.scale.setScalar(scale);mesh.castShadow=true;decor.add(mesh);return mesh;}
for (const [x,z] of [[-5,2],[4,5],[7,-1],[-2,-6],[0,9],[9,4],[-9,-1],[3,-10]]) {
  const base=surfaceAt(x,z);
  const stem= new THREE.Mesh(new THREE.BoxGeometry(.14,.52,.14), new THREE.MeshLambertMaterial({color:0x66864b}));
  addProp(stem,x,base+.26,z,.85);
  const bloom=new THREE.Mesh(new THREE.BoxGeometry(.31,.28,.31),mats.flower); addProp(bloom,x,base+.57,z,.9);
}
// Floating cloud puffs make the horizon feel like a tiny world, not a flat backdrop.
const cloudMat=new THREE.MeshLambertMaterial({color:0xf7fff1,transparent:true,opacity:.72});
for(let i=0;i<7;i++){
  const g=new THREE.Group(); const cx=(random()-.5)*42, cz=(random()-.5)*32, cy=12+random()*8;
  for(let j=0;j<4;j++){const puff=new THREE.Mesh(blockGeo,cloudMat);puff.scale.set(2.6+random()*2,0.65+random()*.35,1.1+random()*.7);puff.position.set((j-1.5)*1.7,random()*.35,random()*.4);g.add(puff);}
  g.position.set(cx,cy,cz);g.userData.baseX=cx;g.userData.speed=.12+random()*.12;scene.add(g);
}
const starGeometry=new THREE.BufferGeometry(), starCount=180, starPositions=new Float32Array(starCount*3);
for(let i=0;i<starCount;i++){const a=random()*Math.PI*2,r=35+random()*45;starPositions[i*3]=Math.cos(a)*r;starPositions[i*3+1]=9+random()*38;starPositions[i*3+2]=Math.sin(a)*r-15;}
starGeometry.setAttribute('position',new THREE.BufferAttribute(starPositions,3));
const stars=new THREE.Points(starGeometry,new THREE.PointsMaterial({color:0xfff1c4,size:.28,transparent:true,opacity:0, sizeAttenuation:true}));scene.add(stars);
const sunDisc=new THREE.Mesh(new THREE.SphereGeometry(1.05,16,12),new THREE.MeshBasicMaterial({color:0xffd78f}));scene.add(sunDisc);
const moonDisc=new THREE.Mesh(new THREE.SphereGeometry(.72,16,12),new THREE.MeshBasicMaterial({color:0xe1edff}));scene.add(moonDisc);

// A tiny block-built explorer, with simple articulated movement and clear silhouette.
const player=new THREE.Group(); scene.add(player);
const avatarMat=(color)=>new THREE.MeshLambertMaterial({color});
function avatarCube(parent,x,y,z,sx,sy,sz,color){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),avatarMat(color));m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
const torso=avatarCube(player,0,1.35,0,.72,.88,.42,0xe3a879);
avatarCube(player,0,.68,0,.5,.46,.48,0xe9c58e);
avatarCube(player,0,2.12,0,.68,.67,.62,0xd1a77c);
avatarCube(player,0,2.22,.322,.46,.3,.025,0x594c42);
avatarCube(player,-.13,2.26,.34,.055,.055,.035,0x334741);avatarCube(player,.13,2.26,.34,.055,.055,.035,0x334741);
const armL=avatarCube(player,-.48,1.38,0,.22,.78,.24,0xd2a176),armR=avatarCube(player,.48,1.38,0,.22,.78,.24,0xd2a176);
const legL=avatarCube(player,-.19,.24,0,.24,.48,.28,0x6c8574),legR=avatarCube(player,.19,.24,0,.24,.48,.28,0x6c8574);
const playerState={x:0,z:0,y:surfaceAt(0,0)+.5,vy:0,grounded:true};player.position.set(playerState.x,playerState.y,playerState.z);

let yaw=.64, pitch=.5, cameraDistance=32, dragging=false, lastX=0,lastY=0, moved=false;
const keys=new Set(); let selected='grass';
const inventory={grass:8,dirt:4,stone:3,wood:6,leaves:5};
const itemNames={grass:'grass',dirt:'earth',stone:'stone',wood:'wood',leaves:'leaves'};
const materialsByType={grass:'grass',dirt:'dirt',stone:'stone',wood:'wood',leaves:'leaves'};
let targetMesh=null, gameTime=.31, daySpeed=1/210, lastFrame=performance.now(), soundOn=false, audioCtx=null;
const toastEl=document.querySelector('#toast');let toastTimer;
function toast(message){toastEl.textContent=message;toastEl.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove('show'),1800);}
function updateInventory(){for(const [type,count] of Object.entries(inventory)){document.querySelector(`#count-${type}`).textContent=String(count).padStart(2,'0');}document.querySelector('#block-count').textContent=`${String(inventory[selected]).padStart(2,'0')} BLOCKS`;}
function choose(item){selected=item;document.querySelectorAll('.slot').forEach(s=>s.classList.toggle('active',s.dataset.item===item));updateInventory();}
document.querySelectorAll('.slot[data-item]').forEach(slot=>slot.addEventListener('click',()=>choose(slot.dataset.item)));
addEventListener('keydown',e=>{if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();keys.add(e.code);const n=Number(e.key);if(n>=1&&n<=5)choose(['grass','dirt','stone','wood','leaves'][n-1]);if(e.code==='Space'&&playerState.grounded){playerState.vy=8;playerState.grounded=false;}if(e.code==='Escape'){dragging=false;}});
addEventListener('keyup',e=>keys.delete(e.code));
renderer.domElement.addEventListener('pointerdown',e=>{if(e.button===0){dragging=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture?.(e.pointerId);}});
renderer.domElement.addEventListener('pointermove',e=>{if(dragging){const dx=e.clientX-lastX,dy=e.clientY-lastY;yaw-=dx*.006;pitch=THREE.MathUtils.clamp(pitch+dy*.004,-.03,.85);lastX=e.clientX;lastY=e.clientY;moved ||= Math.abs(dx)+Math.abs(dy)>2;}});
renderer.domElement.addEventListener('pointerup',e=>{if(dragging){dragging=false;if(!moved){aimAt(e.clientX,e.clientY);mineTarget();}moved=false;}});
renderer.domElement.addEventListener('contextmenu',e=>{e.preventDefault();aimAt(e.clientX,e.clientY);placeBlock();});
renderer.domElement.addEventListener('pointercancel',()=>dragging=false);
renderer.domElement.addEventListener('pointermove',e=>aimAt(e.clientX,e.clientY));
function aimAt(clientX,clientY){const rect=renderer.domElement.getBoundingClientRect();pointer.x=((clientX-rect.left)/rect.width)*2-1;pointer.y=-((clientY-rect.top)/rect.height)*2+1;raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects(blockMeshes,false).filter(h=>h.object.userData.harvestable);targetMesh=hits.length&&hits[0].distance<13?hits[0].object:null;shell.classList.toggle('targeting',!!targetMesh);}
function mineTarget(){if(!targetMesh)return;const block=targetMesh, type=block.userData.type;if(!block.userData.harvestable)return;if(inventory[type]===undefined)inventory[type]=0;inventory[type]=Math.min(99,inventory[type]+1);const {x,y,z}=block.userData;removeBlock(block);const below=blocks.get(keyOf(x,y-1,z));if(below)below.userData.harvestable=true;targetMesh=null;updateInventory();toast(`${type==='grass'?'Grass':type==='wood'?'Wood':type==='leaves'?'Leaves':type==='dirt'?'Earth':'Stone'} collected`);if(soundOn)playTone(570,.045);}
function placeBlock(){if(!targetMesh){toast('Look at a block to choose a spot');return;}if(inventory[selected]<1){toast(`Out of ${itemNames[selected]}`);return;}const hit=raycaster.intersectObject(targetMesh,false)[0];if(!hit)return;const p=hit.point.clone().add(hit.face.normal.clone().multiplyScalar(.51));const x=Math.round(p.x),y=Math.round(p.y),z=Math.round(p.z);if(Math.hypot(x-playerState.x,z-playerState.z)<1.05&&y<playerState.y+2.6){toast('Not enough room there');return;}if(blocks.has(keyOf(x,y,z))){toast('That spot is taken');return;}addBlock(x,y,z,selected,true);inventory[selected]--;updateInventory();toast(`${itemNames[selected][0].toUpperCase()+itemNames[selected].slice(1)} placed`);if(soundOn)playTone(340,.06);}

const movePad=document.querySelector('#move-pad');let padVector={x:0,y:0};let padPointer=null;
movePad.addEventListener('pointerdown',e=>{padPointer=e.pointerId;movePad.setPointerCapture(e.pointerId);updatePad(e);});movePad.addEventListener('pointermove',e=>{if(e.pointerId===padPointer)updatePad(e);});
for(const evt of ['pointerup','pointercancel'])movePad.addEventListener(evt,()=>{padPointer=null;padVector={x:0,y:0};});
function updatePad(e){const r=movePad.getBoundingClientRect();padVector.x=THREE.MathUtils.clamp((e.clientX-(r.left+r.width/2))/(r.width*.34),-1,1);padVector.y=THREE.MathUtils.clamp((e.clientY-(r.top+r.height/2))/(r.height*.34),-1,1);}
document.querySelector('#jump-touch').addEventListener('pointerdown',e=>{e.preventDefault();if(playerState.grounded){playerState.vy=8;playerState.grounded=false;}});
document.querySelector('#mine-touch').addEventListener('pointerdown',e=>{e.preventDefault();aimAt(innerWidth/2,innerHeight*.46);mineTarget();});
document.querySelector('#place-touch').addEventListener('pointerdown',e=>{e.preventDefault();aimAt(innerWidth/2,innerHeight*.46);placeBlock();});
function playTone(freq,duration){try{audioCtx ||= new AudioContext();const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.frequency.value=freq;osc.type='sine';gain.gain.setValueAtTime(.025,audioCtx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);osc.connect(gain);gain.connect(audioCtx.destination);osc.start();osc.stop(audioCtx.currentTime+duration);}catch{}}
document.querySelector('#sound-toggle').addEventListener('click',()=>{soundOn=!soundOn;document.querySelector('#sound-toggle').classList.toggle('on',soundOn);document.querySelector('.sound-label').textContent=soundOn?'SOUND ON':'SOUND OFF';if(soundOn)playTone(520,.11);});

function updateCycle(dt){gameTime=(gameTime+dt*daySpeed)%1;const angle=gameTime*Math.PI*2-Math.PI/2;const daylight=Math.max(0,Math.sin(angle));const dusk=Math.max(0,1-Math.abs(daylight)*1.6);
  const daySky=new THREE.Color('#b5e3ed'), duskSky=new THREE.Color('#efb58c'), nightSky=new THREE.Color('#182945');
  const sky=nightSky.clone().lerp(daySky,THREE.MathUtils.smoothstep(daylight,.04,.42)).lerp(duskSky,dusk*.48);
  scene.background.copy(sky);scene.fog.color.copy(sky);hemi.intensity=.25+daylight*1.9;sunLight.intensity=.14+daylight*2.9;moonLight.intensity=.08+(1-daylight)*.32;stars.material.opacity=THREE.MathUtils.clamp((.24-daylight)*4,0,.92);
  sunLight.position.set(Math.cos(angle)*25,Math.sin(angle)*28+8,17);sunLight.target.position.set(0,1,0);sunDisc.position.set(Math.cos(angle)*37,Math.sin(angle)*32+16,-25);sunDisc.visible=daylight>.02;moonDisc.position.set(-Math.cos(angle)*34,-Math.sin(angle)*30+18,-24);moonDisc.visible=daylight<.25;
  const progress=document.querySelector('#cycle-progress');progress.style.width=`${gameTime*100}%`;
  const hours=Math.floor(gameTime*24),mins=Math.floor((gameTime*24%1)*60),ampm=hours>=12?'PM':'AM',displayHour=hours%12||12;
  document.querySelector('#clock').textContent=`${String(displayHour).padStart(2,'0')}:${String(mins).padStart(2,'0')} ${ampm}`;
  const phase=daylight<.13?'NIGHTFALL':daylight<.38?'BLUE HOUR':daylight>.8?'SUNLIT DAY':'GOLDEN HOUR';document.querySelector('#time-of-day').textContent=phase;
  document.querySelector('#weather-icon').textContent=daylight<.13?'☾':daylight>.75?'☼':'☀';document.querySelector('#weather-text').textContent=daylight<.13?'A quiet night':daylight<.35?'Soft twilight':'Clear skies';
}
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-lastFrame)/1000,.05);lastFrame=now;updateCycle(dt);
  for(const cloud of scene.children){if(cloud.userData.speed){cloud.position.x=cloud.userData.baseX+Math.sin(now*.0001*cloud.userData.speed)*3;}}
  const forward=(keys.has('KeyW')||keys.has('ArrowUp')?-1:0)+(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-padVector.y;
  const sideways=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+padVector.x;
  let mx=Math.sin(yaw)*forward+Math.cos(yaw)*sideways,mz=Math.cos(yaw)*forward-Math.sin(yaw)*sideways;
  const len=Math.hypot(mx,mz);if(len>1){mx/=len;mz/=len;}const speed=5.1;
  const nx=playerState.x+mx*speed*dt,nz=playerState.z+mz*speed*dt;
  if(Math.hypot(nx,nz)<10.6 && surfaceAt(Math.round(nx),Math.round(nz))!==undefined){playerState.x=nx;playerState.z=nz;}
  playerState.vy-=19*dt;playerState.y+=playerState.vy*dt;const floor=surfaceAt(Math.round(playerState.x),Math.round(playerState.z))+.5;
  if(playerState.y<=floor){playerState.y=floor;playerState.vy=0;playerState.grounded=true;}
  player.position.set(playerState.x,playerState.y,playerState.z);if(len>.02){player.rotation.y=Math.atan2(mx,mz);const walk=now*.012;legL.rotation.x=Math.sin(walk)*.55*len;legR.rotation.x=-Math.sin(walk)*.55*len;armL.rotation.x=-Math.sin(walk)*.4*len;armR.rotation.x=Math.sin(walk)*.4*len;}else{legL.rotation.x*=.8;legR.rotation.x*=.8;armL.rotation.x*=.8;armR.rotation.x*=.8;}
  const target=new THREE.Vector3(playerState.x,playerState.y+1.15,playerState.z);
  const horizontal=cameraDistance*Math.cos(pitch);camera.position.set(target.x+Math.sin(yaw)*horizontal,target.y+Math.sin(pitch)*cameraDistance,target.z+Math.cos(yaw)*horizontal);camera.lookAt(target);
  renderer.render(scene,camera);
}
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));}
addEventListener('resize',resize);
updateInventory();updateCycle(0);requestAnimationFrame(animate);
setTimeout(()=>shell.classList.add('ready'),2400);
