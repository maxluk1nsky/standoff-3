import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const $ = s => document.querySelector(s);
const canvas = $('#game');
const renderer = new THREE.WebGLRenderer({canvas, antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9baeb1);
scene.fog = new THREE.Fog(0x9baeb1, 32, 82);
const camera = new THREE.PerspectiveCamera(76, innerWidth/innerHeight, .1, 120);
camera.rotation.order = 'YXZ';

scene.add(new THREE.HemisphereLight(0xe8f2ff, 0x806044, 1.8));
const sun = new THREE.DirectionalLight(0xffdfb1, 2.4);
sun.position.set(-18, 28, 12); sun.castShadow = true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40});
scene.add(sun);

const mat = (c, r=1) => new THREE.MeshStandardMaterial({color:c, roughness:r});
const mats = {
 sand:mat(0xc9a477), stone:mat(0xb78b5e), pale:mat(0xd0ad7f),
 dark:mat(0x69543e), crate:mat(0x866342), blue:mat(0x2679b8),
 red:mat(0xb83d35), skin:mat(0xd3a47e), black:mat(0x20252b)
};
const obstacles = [];
function block(x,y,z,w,h,d,material,collide=true){
 const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
 mesh.position.set(x,y,z); mesh.castShadow=true; mesh.receiveShadow=true; scene.add(mesh);
 if(collide) obstacles.push({x,z,hx:w/2,hz:d/2});
 return mesh;
}
const floor = new THREE.Mesh(new THREE.PlaneGeometry(70,70),mats.sand);
floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; scene.add(floor);
// perimeter and recognizable lanes
block(0,2,-33,68,4,1.5,mats.stone); block(0,2,33,68,4,1.5,mats.stone);
block(-33,2,0,1.5,4,66,mats.stone); block(33,2,0,1.5,4,66,mats.stone);
block(0,1.4,0,8,2.8,5,mats.pale);
block(-12,1.4,-10,5,2.8,3,mats.stone); block(12,1.4,10,5,2.8,3,mats.stone);
block(-17,1.1,1,3,2.2,9,mats.pale); block(17,1.1,-1,3,2.2,9,mats.pale);
block(-7,1.2,16,7,2.4,3,mats.stone); block(8,1.2,-16,7,2.4,3,mats.stone);
block(-23,1.6,-18,4,3.2,4,mats.dark); block(23,1.6,18,4,3.2,4,mats.dark);
for(const [x,z] of [[-5,-13],[5,13],[-14,13],[14,-13],[-25,0],[25,0],[0,24],[0,-24]]) block(x,.7,z,2,1.4,2,mats.crate);
for(const [x,z] of [[-27,-27],[27,-27],[-27,27],[27,27]]){
 const p=new THREE.Mesh(new THREE.CylinderGeometry(.8,1,4,8),mats.dark);p.position.set(x,2,z);p.castShadow=true;scene.add(p);
}
// non-colliding decorative wall bands
for(let z=-28;z<=28;z+=8) block(-32.15,2,z,.15,2.8,1,mats.pale,false);

const player = {pos:new THREE.Vector3(-26,0,25),yaw:Math.PI,pitch:0,hp:100,armor:50,alive:true,credits:800,kills:0,deaths:0};
const key = {};
let locked=false, started=false, scoreBlue=0, scoreRed=0, round=1;
let tabOpen=false, shopOpen=false;
const raycaster = new THREE.Raycaster();
const bots=[];
const teamSpawns={blue:[[-5,24],[-10,22],[5,24],[10,22]],red:[[-5,-24],[-10,-22],[5,-24],[10,-22],[0,-27]]};

function makeCharacter(team){
 const group=new THREE.Group();
 const uniform=team==='blue'?mats.blue:mats.red;
 const darkUniform=mat(team==='blue'?0x183e58:0x55231f);
 const limbMat=mat(team==='blue'?0x245d83:0x7d302b);
 const body=new THREE.Mesh(new THREE.BoxGeometry(.62,.72,.34),uniform);
 body.position.y=1.12;body.castShadow=true;group.add(body);
 const vest=new THREE.Mesh(new THREE.BoxGeometry(.68,.48,.39),darkUniform);
 vest.position.set(0,1.18,-.015);vest.castShadow=true;group.add(vest);
 // Shoulder pads and arms.
 for(const side of [-1,1]){
  const shoulder=new THREE.Mesh(new THREE.SphereGeometry(.19,8,7),uniform);
  shoulder.position.set(side*.4,1.35,0);group.add(shoulder);
  const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.48,3,6),limbMat);
  arm.position.set(side*.43,1.02,-.04);arm.rotation.z=side*-.12;arm.castShadow=true;group.add(arm);
  const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.5,3,6),darkUniform);
  leg.position.set(side*.17,.43,0);leg.castShadow=true;group.add(leg);
  const boot=new THREE.Mesh(new THREE.BoxGeometry(.25,.15,.38),mats.black);
  boot.position.set(side*.17,.12,-.07);group.add(boot);
 }
 const head=new THREE.Mesh(new THREE.SphereGeometry(.23,12,10),mats.skin);
 head.position.y=1.72;head.castShadow=true;group.add(head);
 const helmet=new THREE.Mesh(new THREE.SphereGeometry(.29,12,8,0,Math.PI*2,0,Math.PI/2),mat(team==='blue'?0x193e59:0x542522));
 helmet.position.y=1.83;group.add(helmet);
 const visor=new THREE.Mesh(new THREE.BoxGeometry(.3,.08,.08),mats.black);
 visor.position.set(0,1.75,-.21);group.add(visor);
 // Visible rifle with stock, barrel and magazine.
 const rifle=new THREE.Group();
 const receiver=new THREE.Mesh(new THREE.BoxGeometry(.14,.14,.62),mats.black);receiver.position.z=-.42;rifle.add(receiver);
 const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.42,8),mat(0x42484e));barrel.rotation.x=Math.PI/2;barrel.position.set(0,.01,-.92);rifle.add(barrel);
 const stock=new THREE.Mesh(new THREE.BoxGeometry(.12,.12,.24),darkUniform);stock.position.z=-.04;rifle.add(stock);
 const mag=new THREE.Mesh(new THREE.BoxGeometry(.09,.24,.12),mat(0x30363b));mag.position.set(0,-.16,-.45);rifle.add(mag);
 rifle.position.set(.13,1.2,-.25);group.add(rifle);
 group.userData.body=body;
 return group;
}
function addBot(team,index){
 const g=makeCharacter(team);const spawn=randomSafePosition(team,false);
 g.position.copy(spawn);scene.add(g);
 bots.push({id:`${team}-${index}`,team,index,g,hp:100,alive:true,state:'patrol',target:null,waypoint:null,think:Math.random()*.4,fire:Math.random(),strafe:Math.random()<.5?-1:1,patrolAngle:Math.random()*6.28,kills:0,deaths:0,respawn:0});
}
for(let i=0;i<4;i++)addBot('blue',i);
for(let i=0;i<5;i++)addBot('red',i);
player.pos.copy(randomSafePosition(null,false));

function isBlocked(x,z,r=.55){
 for(const o of obstacles){
  const px=Math.max(o.x-o.hx,Math.min(x,o.x+o.hx));
  const pz=Math.max(o.z-o.hz,Math.min(z,o.z+o.hz));
  if((x-px)**2+(z-pz)**2<r*r)return true;
 }
 return Math.abs(x)>31||Math.abs(z)>31;
}
function randomSafePosition(team=null, avoidPlayer=true){
 // Spawn points are sampled across the playable arena, then checked against
 // every solid obstacle and nearby living character.
 for(let attempt=0;attempt<500;attempt++){
  const x=(Math.random()-.5)*56;
  const z=(Math.random()-.5)*56;
  if(isBlocked(x,z,.9))continue;
  if(avoidPlayer&&player.alive&&Math.hypot(x-player.pos.x,z-player.pos.z)<5)continue;
  let crowded=false;
  for(const b of bots){
   if(b.alive&&Math.hypot(x-b.g.position.x,z-b.g.position.z)<3.2){crowded=true;break;}
  }
  if(!crowded)return new THREE.Vector3(x,0,z);
 }
 // Guaranteed clear fallback away from the perimeter and central cover.
 for(const [x,z] of [[-25,24],[25,24],[-25,-24],[25,-24],[0,27],[0,-27],[-27,0],[27,0]]){
  if(!isBlocked(x,z,.9))return new THREE.Vector3(x,0,z);
 }
 return new THREE.Vector3(-26,0,25);
}
function hasLOS(from,to){
 const a=from.clone();a.y+=1.3;
 const b=to.clone();b.y+=1.1;
 const dir=b.sub(a);const dist=dir.length();dir.normalize();
 raycaster.set(a,dir);raycaster.far=dist;
 const hits=raycaster.intersectObjects(scene.children.filter(o=>o.isMesh && o.geometry.type==='BoxGeometry'),false);
 return hits.length===0;
}
function moveEntity(pos,dx,dz,r=.5){
 const nx=pos.x+dx,nz=pos.z+dz;
 if(!isBlocked(nx,pos.z,r))pos.x=nx;
 if(!isBlocked(pos.x,nz,r))pos.z=nz;
}
function closestEnemy(bot){
 let best=null,dist=Infinity;
 if(bot.team==='red'&&player.alive){
  const d=bot.g.position.distanceTo(player.pos);
  if(d<dist&&d<27&&hasLOS(bot.g.position,player.pos)){best={kind:'player',pos:player.pos};dist=d;}
 }
 for(const other of bots){
  if(!other.alive||other.team===bot.team)continue;
  const d=bot.g.position.distanceTo(other.g.position);
  if(d<dist&&d<29&&hasLOS(bot.g.position,other.g.position)){best={kind:'bot',ref:other,pos:other.g.position};dist=d;}
 }
 return best;
}
function moveToward(bot,target,dt,speed){
 const p=bot.g.position, dx=target.x-p.x,dz=target.z-p.z,dist=Math.hypot(dx,dz);
 if(dist>.01)moveEntity(p,dx/dist*speed*dt,dz/dist*speed*dt,.48);
 return dist;
}
function damagePlayer(amount,source){
 if(!player.alive)return;
 const absorbed=Math.min(player.armor,amount*.55);
 player.armor-=absorbed;player.hp=Math.max(0,player.hp-(amount-absorbed));
 updateHUD();
 if(player.hp<=0){
  player.alive=false;player.deaths++;player.pos.set(0,-100,0);
  addFeed(`${source} выбил тебя`);
  setTimeout(()=>{player.pos.copy(randomSafePosition(null,false));player.hp=100;player.armor=50;player.alive=true;player.credits+=300;updateHUD();toast('Ты возродился в новой точке')},2800);
 }
}
function damageBot(bot,amount,killer='Игрок'){
 if(!bot.alive)return;
 bot.hp-=amount;
 if(bot.hp<=0){
  bot.alive=false;bot.deaths++;bot.g.visible=false;bot.respawn=4.2;
  if(bot.team==='red'){scoreBlue++;player.kills++;player.credits+=300;addFeed(`${killer} ➜ ${bot.id}`)}
  else {scoreRed++;addFeed(`${bot.id} ➜ союзник`)}
  updateHUD();renderBoard();
  if(scoreBlue>=10||scoreRed>=10){
   round++;scoreBlue=0;scoreRed=0;player.credits+=800;
   toast(`Раунд ${round}`);resetMatchActors();updateHUD();
  }
 }
}
function resetMatchActors(){
 bots.forEach(b=>{b.alive=false;});
 player.hp=100;player.armor=50;player.alive=true;player.pos.copy(randomSafePosition(null,false));
 bots.forEach(b=>{b.hp=100;b.g.visible=true;b.g.position.copy(randomSafePosition(b.team,true));b.alive=true;b.state='patrol';b.target=null;b.waypoint=null;});
}
function botShoot(bot,target){
 if(bot.fire>0)return;
 bot.fire=.65+Math.random()*.55;
 const distance=bot.g.position.distanceTo(target.pos);
 const accuracy=Math.max(.15,.72-distance/48);
 if(Math.random()<accuracy){
  if(target.kind==='player')damagePlayer(8+Math.random()*7,bot.id);
  else damageBot(target.ref,12+Math.random()*10,bot.id);
 }
}
function updateBot(bot,dt){
 if(!bot.alive){
  bot.respawn-=dt;
  if(bot.respawn<=0){
   bot.g.position.copy(randomSafePosition(bot.team,true));bot.hp=100;bot.alive=true;bot.g.visible=true;bot.state='patrol';bot.fire=.5;bot.target=null;bot.waypoint=null;
  }
  return;
 }
 bot.fire-=dt;bot.think-=dt;
 if(bot.think<=0){
  bot.think=.18+Math.random()*.2;
  bot.target=closestEnemy(bot);
  if(bot.target)bot.state='engage';
  else if(bot.state==='engage')bot.state='patrol';
  if(bot.state==='patrol'&&(!bot.waypoint||bot.g.position.distanceTo(bot.waypoint)<2)){
   const sign=bot.team==='blue'?1:-1;
   bot.waypoint=new THREE.Vector3((Math.random()-.5)*38,0,sign*(8+Math.random()*18));
  }
 }
 const p=bot.g.position;
 if(bot.target){
  const t=bot.target;
  const dist=p.distanceTo(t.pos);
  bot.g.rotation.y=Math.atan2(t.pos.x-p.x,t.pos.z-p.z);
  if(dist>12)moveToward(bot,t.pos,dt,bot.team==='blue'?3.2:3.0);
  else if(dist<6){
   // Move sideways and back instead of standing still at point blank.
   const angle=Math.atan2(t.pos.z-p.z,t.pos.x-p.x)+Math.PI/2*bot.strafe;
   moveEntity(p,Math.cos(angle)*2.1*dt,Math.sin(angle)*2.1*dt,.5);
   if(Math.random()<.008)bot.strafe*=-1;
  } else if(Math.random()<.035)bot.strafe*=-1;
  if(dist<24&&hasLOS(p,t.pos))botShoot(bot,t);
  else if(dist<26){ // break line of sight: reposition toward a side angle
   const side=new THREE.Vector3(t.pos.x-p.x,0,t.pos.z-p.z).normalize();
   const flank=new THREE.Vector3(p.x+side.z*bot.strafe*5,0,p.z-side.x*bot.strafe*5);
   moveToward(bot,flank,dt,2.6);
  }
 }else if(bot.waypoint){
  const d=moveToward(bot,bot.waypoint,dt,1.65);
  bot.g.rotation.y=Math.atan2(bot.waypoint.x-p.x,bot.waypoint.z-p.z);
 }
}
function updatePlayer(dt){
 if(!player.alive||shopOpen||tabOpen)return;
 const forward=new THREE.Vector3(-Math.sin(player.yaw),0,-Math.cos(player.yaw));
 const right=new THREE.Vector3(Math.cos(player.yaw),0,-Math.sin(player.yaw));
 const v=new THREE.Vector3();
 if(key.KeyW)v.add(forward);if(key.KeyS)v.sub(forward);
 if(key.KeyD)v.add(right);if(key.KeyA)v.sub(right);
 if(v.lengthSq()){v.normalize().multiplyScalar((key.ShiftLeft||key.ShiftRight?8.2:5.2)*dt);moveEntity(player.pos,v.x,v.z,.48);}
 camera.position.set(player.pos.x,1.68,player.pos.z);
 camera.rotation.set(player.pitch,player.yaw,0,'YXZ');
}
const weapons={
 P250:{price:0,mag:13,reserve:52,damage:34,delay:.32,reload:1.25,spread:.012,desc:'Стартовый пистолет'},
 AKR:{price:2700,mag:30,reserve:90,damage:27,delay:.105,reload:1.8,spread:.025,desc:'Автомат · высокий урон'},
 M4:{price:3100,mag:30,reserve:90,damage:24,delay:.09,reload:1.7,spread:.019,desc:'Автомат · точная очередь'},
 AWP:{price:4750,mag:5,reserve:20,damage:100,delay:1.15,reload:2.2,spread:.002,desc:'Снайперская винтовка'},
 SMG:{price:1500,mag:32,reserve:96,damage:19,delay:.075,reload:1.55,spread:.035,desc:'ПП · высокая скорострельность'}
};
let currentWeapon='P250',ammo=13,reserve=52,lastShot=0,reloading=false;
const shopItems=['AKR','M4','AWP','SMG'];
function setWeapon(name){
 currentWeapon=name;ammo=weapons[name].mag;reserve=weapons[name].reserve;reloading=false;
 $('#weaponName').textContent=name;updateHUD();toast(`${name} экипирован`);
}
function updateHUD(){
 $('#health').textContent=Math.ceil(player.hp);$('#armor').textContent=Math.ceil(player.armor);
 $('#credits').textContent=player.credits;$('#shopCredits').textContent=player.credits;
 $('#ammo').textContent=ammo;$('#reserve').textContent=reserve;
 $('#blueScore').textContent=scoreBlue;$('#redScore').textContent=scoreRed;
 $('#weaponName').textContent=currentWeapon;
}
function toast(text){
 const el=$('#toast');el.textContent=text;el.classList.add('show');
 clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),1500);
}
function addFeed(text){
 const el=document.createElement('div');el.className='feedline';el.textContent=text;$('#feed').prepend(el);
 while($('#feed').children.length>5)$('#feed').lastChild.remove();
 setTimeout(()=>el.remove(),4500);
}
function reload(){
 if(reloading||ammo===weapons[currentWeapon].mag||reserve<=0||!player.alive)return;
 reloading=true;toast('Перезарядка…');
 const w=weapons[currentWeapon];
 setTimeout(()=>{const need=w.mag-ammo;const take=Math.min(need,reserve);ammo+=take;reserve-=take;reloading=false;updateHUD();toast('Готово')},w.reload*1000);
}
function playerShoot(){
 if(!locked||shopOpen||!player.alive||reloading)return;
 const w=weapons[currentWeapon],now=performance.now()/1000;
 if(now-lastShot<w.delay)return;lastShot=now;
 if(ammo<=0){toast('Нажми R — нет патронов');return;}
 ammo--;updateHUD();
 camera.updateMatrixWorld(true);
 raycaster.setFromCamera(new THREE.Vector2((Math.random()-.5)*w.spread,(Math.random()-.5)*w.spread),camera);
 const targets=[];
 bots.forEach(b=>{if(b.alive&&b.team==='red'){b.g.traverse(o=>{if(o.isMesh)targets.push(o)})}});
 raycaster.far=90;
 const hit=raycaster.intersectObjects(targets,false)[0];
 if(hit){
  const bot=bots.find(b=>b.team==='red'&&b.alive&&b.g.getObjectById(hit.object.id));
  if(bot){$('#hitmarker').classList.remove('show');void $('#hitmarker').offsetWidth;$('#hitmarker').classList.add('show');damageBot(bot,w.damage);}
 }
 if(ammo===0)toast('Магазин пуст — R для перезарядки');
}
function openShop(){
 if(!started||shopOpen)return;
 shopOpen=true;$('#shop').classList.remove('hidden');$('#shopCredits').textContent=player.credits;
 if(locked)document.exitPointerLock();
}
function closeShop(){shopOpen=false;$('#shop').classList.add('hidden');canvas.requestPointerLock();}
function buildShop(){
 $('#shopGrid').innerHTML='';
 shopItems.forEach(name=>{
  const w=weapons[name],card=document.createElement('div');card.className='item';
  card.innerHTML=`<strong>${name}</strong><p>${w.desc}<br>${w.mag} патронов · ${w.damage} урон</p><button>${w.price} CR · КУПИТЬ</button>`;
  const btn=card.querySelector('button');
  btn.onclick=()=>{if(player.credits<w.price){toast('Недостаточно кредитов');return;}player.credits-=w.price;setWeapon(name);$('#shopCredits').textContent=player.credits;};
  $('#shopGrid').append(card);
 });
}
buildShop();
$('#closeShop').onclick=closeShop;
function renderBoard(){
 const rows=[];
 rows.push({name:'ТЫ',team:'blue',k:player.kills,d:player.deaths});
 bots.forEach(b=>rows.push({name:b.id.toUpperCase(),team:b.team,k:b.kills,d:b.deaths}));
 rows.sort((a,b)=>b.k-a.k);
 $('#boardRows').innerHTML=rows.map(r=>`<div class="board-row"><span class="bname ${r.team}">${r.name}</span><span>${r.k}</span><span>${r.d}</span></div>`).join('');
}
function toggleBoard(show){tabOpen=show;$('#scoreboard').classList.toggle('hidden',!show);if(show)renderBoard();}
document.addEventListener('keydown',e=>{
 key[e.code]=true;
 if(e.code==='KeyR'&&!e.repeat)reload();
 if(e.code==='KeyB'&&!e.repeat){if(shopOpen)closeShop();else openShop();}
 if(e.code==='Tab'){e.preventDefault();toggleBoard(true);}
});
document.addEventListener('keyup',e=>{key[e.code]=false;if(e.code==='Tab')toggleBoard(false)});
document.addEventListener('mousemove',e=>{if(!locked)return;player.yaw-=e.movementX*.0022;player.pitch=THREE.MathUtils.clamp(player.pitch-e.movementY*.0022,-1.25,1.25)});
document.addEventListener('mousedown',e=>{if(e.button===0)playerShoot()});
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===canvas});
canvas.addEventListener('click',()=>{if(started&&!locked&&!shopOpen)canvas.requestPointerLock()});
$('#play').onclick=()=>{$('#start').classList.add('hidden');started=true;canvas.requestPointerLock();toast('Уничтожь 10 противников, чтобы выиграть раунд')};

const clock=new THREE.Clock();
function animate(){
 requestAnimationFrame(animate);
 const dt=Math.min(clock.getDelta(),.04);
 if(started){
  updatePlayer(dt);
  bots.forEach(b=>updateBot(b,dt));
 }
 renderer.render(scene,camera);
}
animate();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
updateHUD();renderBoard();
