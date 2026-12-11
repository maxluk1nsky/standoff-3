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
scene.fog = new THREE.Fog(0x9baeb1, 85, 205);
const camera = new THREE.PerspectiveCamera(76, innerWidth/innerHeight, .1, 240);
camera.rotation.order = 'YXZ';
scene.add(camera); // Required so the first-person view model attached to the camera is rendered.
const mat = (c, r=1) => new THREE.MeshStandardMaterial({color:c, roughness:r});

// First-person weapon model: visible hands, receiver, magazine and weapon-specific attachments.
const viewModel=new THREE.Group();
camera.add(viewModel);
viewModel.position.set(.34,-.31,-.62);
const vmSleeve=mat(0x263e50), vmGlove=mat(0x34383b), vmMetal=mat(0x242a30,.42), vmMetal2=mat(0x596168,.38);
function vmBox(parent,w,h,d,x,y,z,material){
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);parent.add(m);return m;
}
function buildViewWeapon(name){
 while(viewModel.children.length)viewModel.remove(viewModel.children[0]);
 const arm=new THREE.Group();viewModel.add(arm);
 const sleeve=new THREE.Mesh(new THREE.CylinderGeometry(.105,.14,.48,8),vmSleeve);
 sleeve.rotation.x=Math.PI/2;sleeve.rotation.z=-.22;sleeve.position.set(-.19,-.13,.14);arm.add(sleeve);
 const glove=new THREE.Mesh(new THREE.SphereGeometry(.105,8,7),vmGlove);
 glove.scale.set(1,.8,1.35);glove.position.set(-.02,-.04,-.24);arm.add(glove);
 const weapon=new THREE.Group();arm.add(weapon);
 if(name==='KNIFE'){
  vmBox(weapon,.10,.10,.28,.05,-.08,-.28,vmGlove);
  vmBox(weapon,.055,.07,.45,.05,-.08,-.64,vmMetal2);
  const blade=new THREE.Mesh(new THREE.BoxGeometry(.045,.035,.43),new THREE.MeshStandardMaterial({color:0xb8c3c9,metalness:.7,roughness:.25}));
  blade.position.set(.05,-.07,-1.02);weapon.add(blade);
  vmBox(weapon,.05,.025,.34,.05,-.045,-1.04,vmMetal2);
 }else if(name==='P250'){
  vmBox(weapon,.17,.15,.38,.04,.01,-.42,vmMetal);
  vmBox(weapon,.12,.27,.12,.04,-.18,-.34,vmMetal2);
  vmBox(weapon,.055,.24,.11,.04,-.17,-.35,vmMetal);
  vmBox(weapon,.11,.09,.16,.04,-.11,-.18,vmGlove);
  vmBox(weapon,.055,.06,.36,.04,.02,-.72,vmMetal2);
 }else{
  const sniper=name==='AWP';
  const scale=sniper?1.18:1;
  vmBox(weapon,.17,.17,.76*scale,.04,.01,-.53,vmMetal);
  vmBox(weapon,.085,.085,.62*scale,.04,.02,-1.17,vmMetal2);
  vmBox(weapon,.13,.14,.3,.04,-.02,-.12,vmSleeve);
  vmBox(weapon,.11,.27,.16,.04,-.19,-.48,vmMetal);
  vmBox(weapon,.12,.11,.28,.04,-.04,-.05,vmGlove);
  // Foregrip and handguard on weapons that support a front grip.
  if(name==='AKR'||name==='M4'||name==='SMG'){
   vmBox(weapon,.12,.18,.13,.04,-.13,-.83,vmGlove);
   vmBox(weapon,.21,.08,.28,.04,.13,-.82,vmMetal);
   if(name==='M4')vmBox(weapon,.075,.16,.13,.04,.16,-.54,vmMetal2);
  }
  if(sniper){
   vmBox(weapon,.12,.12,.38,.04,.2,-.55,vmMetal2);
   vmBox(weapon,.22,.11,.1,.04,.2,-.56,vmMetal);
  }
 }
 arm.position.set(0,0,0);
}


scene.add(new THREE.HemisphereLight(0xe8f2ff, 0x806044, 1.8));
const sun = new THREE.DirectionalLight(0xffdfb1, 2.4);
sun.position.set(-18, 28, 12); sun.castShadow = true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-95,right:95,top:95,bottom:-95});
scene.add(sun);

// Procedural tiling materials: generated locally, so the map has texture without external assets.
function proceduralTexture(base, speckle, count=1800, size=512){
 const c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d');
 ctx.fillStyle=base;ctx.fillRect(0,0,size,size);
 let seed=17;const rand=()=>{seed=(seed*9301+49297)%233280;return seed/233280};
 for(let i=0;i<count;i++){
  const x=rand()*size,y=rand()*size,r=.4+rand()*3.2;
  ctx.globalAlpha=.08+rand()*.22;ctx.fillStyle=speckle;
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
 }
 ctx.globalAlpha=1;
 const tex=new THREE.CanvasTexture(c);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
const sandTex=proceduralTexture('#b99668','#6f5639',4200), plasterTex=proceduralTexture('#c9a77d','#806344',2400), stoneTex=proceduralTexture('#92775a','#443a30',1800), woodTex=proceduralTexture('#765338','#2d2118',1500);
sandTex.repeat.set(18,18);plasterTex.repeat.set(3,3);stoneTex.repeat.set(3,3);woodTex.repeat.set(2,3);
const brickTex=proceduralTexture('#a77c59','#523c2b',3600);
brickTex.repeat.set(4,3);
const mats={
 sand:new THREE.MeshStandardMaterial({map:sandTex,color:0xffffff,roughness:1}),
 stone:new THREE.MeshStandardMaterial({map:plasterTex,color:0xffffff,roughness:.96}),
 pale:new THREE.MeshStandardMaterial({map:plasterTex,color:0xe1c49b,roughness:.96}),
 dark:new THREE.MeshStandardMaterial({map:stoneTex,color:0xffffff,roughness:1}),
 crate:new THREE.MeshStandardMaterial({map:woodTex,color:0xffffff,roughness:1}),
 brick:new THREE.MeshStandardMaterial({map:brickTex,color:0xffffff,roughness:.98}),
 blue:mat(0x2679b8),red:mat(0xb83d35),skin:mat(0xd3a47e),black:mat(0x20252b)
};
const obstacles=[];
function block(x,y,z,w,h,d,material,collide=true){
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
 mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
 if(collide)obstacles.push({x,z,hx:w/2,hz:d/2});return mesh;
}
function roof(x,z,w,d,y=5,material=mats.dark){return block(x,y,z,w,.45,d,material,false)}
function arch(x,z,width=5,height=4,depth=1,axis='z'){
 // A broad walk-through arch: side piers and a heavy lintel leave the centre open.
 if(axis==='z'){
  block(x-width/2+.42,height/2,z, .84,height,depth,mats.stone);
  block(x+width/2-.42,height/2,z, .84,height,depth,mats.stone);
  block(x,height-.42,z,width,.84,depth,mats.pale);
 }else{
  block(x,height/2,z-width/2+.42,depth,height,.84,mats.stone);
  block(x,height/2,z+width/2-.42,depth,height,.84,mats.stone);
  block(x,height-.42,z,depth,.84,width,mats.pale);
 }
}
// Sandstone-inspired arena: open central courtyard, long lane, market alley and two raised site courtyards.
const floor=new THREE.Mesh(new THREE.PlaneGeometry(180,180),mats.sand);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
// Perimeter walls and corner towers.
block(0,2.8,-90,180,5.6,1.6,mats.stone);block(0,2.8,90,180,5.6,1.6,mats.stone);
block(-90,2.8,0,1.6,5.6,180,mats.stone);block(90,2.8,0,1.6,5.6,180,mats.stone);
for(const [x,z] of [[-86,-86],[86,-86],[-86,86],[86,86]]){
 block(x,3,z,5,6,5,mats.pale);roof(x,z,5.8,5.8,6.15,mats.dark);
 for(let k=-1;k<=1;k++)block(x+k*1.35,4.2,z-2.56,.55,1.2,.25,mats.dark,false);
}
// Central courtyard and the iconic long mid passage.
block(-13,2.1,0,1.2,4.2,18,mats.stone);block(13,2.1,0,1.2,4.2,18,mats.stone);
arch(-13,0,5,4.2,1.2,'x');arch(13,0,5,4.2,1.2,'x');
block(0,1.45,-11,7,2.9,1.1,mats.pale);block(0,1.45,11,7,2.9,1.1,mats.pale);
// Mid cover: low stone planters, stacked crates and a central fountain-like plinth.
block(0,.65,0,3.8,1.3,3.8,mats.dark);
block(-7,.55,-4,3.2,1.1,1.3,mats.pale);block(7,.55,4,3.2,1.1,1.3,mats.pale);
// A-site: raised courtyard to the west, with steps, market facade and awnings.
block(-23,.35,-17,16,.7,17,mats.pale,false);
for(let i=0;i<4;i++)block(-29+i*1.25,.25,-8-i*.05,1,.5,2.2,mats.dark,false);
block(-27,2,-23,10,4,1.2,mats.stone);block(-32,2,-18,1.2,4,10,mats.stone);block(-22,2,-18,1.2,4,10,mats.stone);
arch(-27,-23,4,3.4,1.3,'z');
block(-27,4.2,-16,11,.35,5,mats.dark,false); // shaded market awning
for(let x=-31;x<=-23;x+=2)block(x,2.8,-13,.16,3,.16,mats.dark,false);
block(-21,.8,-26,3,1.6,3,mats.crate);block(-30,.65,-27,2,1.3,2,mats.crate);
// B-site: enclosed eastern courtyard, arches, balcony and stacked cover.
block(23,.3,18,16,.6,17,mats.pale,false);
block(19,2,24,1.2,4,12,mats.stone);block(29,2,24,1.2,4,12,mats.stone);block(24,2,30,11,4,1.2,mats.stone);
arch(24,18,5,3.8,1.2,'z');
block(24,4.3,12,12,.45,5,mats.dark,false);block(24,4.8,14,12,.25,1,mats.pale,false);
block(18,.8,15,2,1.6,2,mats.crate);block(28,.8,22,2.4,1.6,2.4,mats.crate);block(24,.65,27,3,1.3,1.5,mats.dark);
// North long lane: broken walls, a two-storey sandstone building and a balcony.
block(-8,2,-25,12,4,1.1,mats.stone);block(8,2,-25,12,4,1.1,mats.stone);
arch(0,-25,6,3.7,1.2,'z');
block(9,2.6,-31,10,5.2,1.2,mats.pale);block(14,2.6,-27,1.2,5.2,8,mats.pale);
roof(9,-30,11,4.5,5.4,mats.dark);block(9,4.2,-29.25,8,.35,.3,mats.dark,false);
// South alley / market stalls with cloth canopies and support poles.
block(-8,1.8,25,11,3.6,1,mats.stone);block(8,1.8,25,11,3.6,1,mats.stone);
for(const x of [-15,-9,7,13]){block(x,2.8,20,.18,3,.18,mats.dark,false);block(x,2.8,28,.18,3,.18,mats.dark,false);}
const canopy1=block(-12,4,24,7,.18,9,mat(0xa34e36),false);canopy1.rotation.z=.04;
const canopy2=block(10,4,24,7,.18,9,mat(0xc29a56),false);canopy2.rotation.z=-.04;
// Decorative barrels, pots, rubble, lamps, wall trim and tiled floor strips.
function cylinder(x,y,z,rt,rb,h,material,sides=10){const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,sides),material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m;}
for(const [x,z] of [[-18,-7],[-30,-12],[16,8],[30,15],[-7,29],[5,29]]){cylinder(x,.65,z,.55,.62,1.3,mats.crate,12);cylinder(x,1.32,z,.57,.57,.12,mats.dark,12);}
for(const [x,z] of [[-18,-22],[-31,-20],[17,27],[31,8],[-4,17],[5,-17]]){
 cylinder(x,.35,z,.48,.62,.7,mat(0x9b6845),9);
 const plant=new THREE.Mesh(new THREE.SphereGeometry(.55,7,5),mat(0x657447));plant.position.set(x,.95,z);plant.scale.y=.7;scene.add(plant);
}
for(let z=-30;z<=30;z+=6){block(-33.15,3,z,.12,.25,2.4,mats.dark,false);block(33.15,3,z,.12,.25,2.4,mats.dark,false);}
for(const [x,z] of [[-5,-8],[5,8],[-19,3],[19,-3]]){
 block(x,.12,z,3,.24,1.2,mats.dark,false);block(x,.25,z,.15,.25,1.25,mats.pale,false);
}
// Wall lanterns and small stone details.
for(const [x,z,rot] of [[-13,-15,0],[13,15,Math.PI],[0,-32,0],[0,32,Math.PI]]){
 const pole=cylinder(x,2.3,z,.09,.12,2.4,mats.dark,8);pole.rotation.z=.05;
 const lamp=new THREE.Mesh(new THREE.BoxGeometry(.48,.42,.48),mat(0xd5a45b));lamp.position.set(x,3.65,z);scene.add(lamp);
}

// Expanded outer neighbourhood: low houses, alleys, fences, doors, windows and rooftop details.
const windowMat=mat(0x34434a,.45), doorMat=mat(0x4a3022), fenceMat=mat(0x6d563e);
function house(x,z,w,d,h=5){
 block(x,h/2,z,w,h,d,mats.pale);
 // Flat parapet roof and dark roof coping.
 block(x,h+.18,z,w+.45,.36,d+.45,mats.dark,false);
 // Front door and paired inset-looking windows on the face toward the centre.
 const face=z>0?z-d/2-.012:z+d/2+.012;
 block(x,1.25,face,.95,2.5,.12,doorMat,false);
 for(const dx of [-w*.28,w*.28]){
  block(x+dx,2.8,face,.9,1.05,.14,windowMat,false);
  block(x+dx,2.8,face+(z>0?-.08:.08),1.08,.12,.18,mats.dark,false);
  block(x+dx,2.8,face+(z>0?-.08:.08),.12,1.2,.18,mats.dark,false);
 }
 // Roof access hut and a small awning.
 block(x+w*.24,h+.75,z,.95,1.15,.95,mats.stone,false);
 block(x,2.85,face+(z>0?-.9:.9),2.3,.18,1.5,mat(0x9a583b),false);
}
function fenceLine(x1,z1,x2,z2){
 const length=Math.hypot(x2-x1,z2-z1),steps=Math.max(2,Math.floor(length/2));
 for(let i=0;i<=steps;i++){
  const t=i/steps,x=x1+(x2-x1)*t,z=z1+(z2-z1)*t;
  block(x,.85,z,.18,1.7,.18,fenceMat);
 }
 for(const y of [.48,1.22]){
  const rail=block((x1+x2)/2,y,(z1+z2)/2,length,.13,.13,woodTex?mats.crate:fenceMat,false);
  rail.rotation.y=-Math.atan2(z2-z1,x2-x1);
 }
}
// Flanking houses leave broad, readable lanes through the enlarged combat space.
house(-38,-17,9,10,5.2);house(38,-17,9,10,5.2);
house(-38,17,9,10,5.2);house(38,17,9,10,5.2);
house(-27,-39,8,7,4.4);house(27,-39,8,7,4.4);
house(-27,39,8,7,4.4);house(27,39,8,7,4.4);
// Yard fences and broken fence sections create cover without sealing the routes.
fenceLine(-45,-31,-45,-20);fenceLine(-45,-20,-40,-20);
fenceLine(45,-31,45,-20);fenceLine(45,-20,40,-20);
fenceLine(-45,20,-45,31);fenceLine(-45,20,-40,20);
fenceLine(45,20,45,31);fenceLine(45,20,40,20);
// Rooftop vents, AC units, steps, signs and scattered street props.
for(const [x,z] of [[-38,-17],[38,-17],[-38,17],[38,17],[-27,-39],[27,-39],[-27,39],[27,39]]){
 block(x+2.2,5.65,z,1.3,.65,1.1,mats.dark,false);
 block(x-2.2,.45,z+5.8,2.2,.9,1.2,mats.stone,false);
 block(x,3.9,z+(z>0?-5.1:5.1),2.4,.22,.35,mats.dark,false);
}
for(let i=0;i<18;i++){
 const x=-43+(i%6)*17.2,z=-8+Math.floor(i/6)*8;
 const crate=block(x,.55,z,1.1,1.1,1.1,mats.crate);
 if(i%2===0)block(x,.9,z,1.16,.12,1.16,mats.dark,false);
}
// Outer neighbourhood: broad, readable streets, detached houses and open courtyards.
house(-61,-47,13,11,5.5);house(61,-47,13,11,5.5);
house(-61,47,13,11,5.5);house(61,47,13,11,5.5);
house(-66,-15,11,13,5);house(66,-15,11,13,5);
house(-66,15,11,13,5);house(66,15,11,13,5);
house(-42,-62,12,10,4.8);house(42,-62,12,10,4.8);
house(-42,62,12,10,4.8);house(42,62,12,10,4.8);
// Long low perimeter buildings and open fence courtyards add cover without creating a maze.
for(const [x,z,w,d] of [[-27,-62,17,8],[27,-62,17,8],[-27,62,17,8],[27,62,17,8]]){
 block(x,2.1,z,w,4.2,d,mats.stone);
 roof(x,z,w+.5,d+.5,4.35,mats.dark);
 for(let j=-1;j<=1;j++)block(x+j*4,2.6,z-d/2-.08,1.25,1.3,.16,windowMat,false);
}
fenceLine(-78,-55,-58,-55);fenceLine(58,-55,78,-55);
fenceLine(-78,55,-58,55);fenceLine(58,55,78,55);
// Two clearly marked rectangular team spawn pads. Spawn positions are confined to these pads.
function spawnPad(team,z){
 const color=team==='blue'?0x167ed0:0xc52c2c;
 const glow=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.22,side:THREE.DoubleSide});
 const pad=new THREE.Mesh(new THREE.PlaneGeometry(30,18),glow);
 pad.rotation.x=-Math.PI/2;pad.position.set(0,.035,z);scene.add(pad);
 const edgeMat=mat(color,.7);
 block(0,.18,z-9,30,.3,.45,edgeMat,false);
 block(0,.18,z+9,30,.3,.45,edgeMat,false);
 block(-15,.18,z, .45,.3,18,edgeMat,false);
 block(15,.18,z, .45,.3,18,edgeMat,false);
 // Large team-coloured backboard and simple team label.
 block(0,2.2,z+(team==='blue'?9.5:-9.5),12,3.8,.65,team==='blue'?mats.blue:mats.red,false);
 for(let x=-12;x<=12;x+=4)block(x,1.25,z+(team==='blue'?8.1:-8.1),.18,2.5,.18,mats.dark,false);
}
spawnPad('blue',76);spawnPad('red',-76);

const player = {pos:new THREE.Vector3(-26,0,25),yaw:0,pitch:0,hp:100,armor:50,alive:true,credits:800,kills:0,deaths:0};
const key = {};
let locked=false, started=false, scoreBlue=0, scoreRed=0, round=1;
let tabOpen=false, shopOpen=false;
const raycaster = new THREE.Raycaster();
const bots=[];
const teamSpawns={
 blue:[[-10,72],[-5,76],[0,72],[5,76],[10,72],[0,80]],
 red:[[-10,-72],[-5,-76],[0,-72],[5,-76],[10,-72],[0,-80]]
};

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
player.pos.copy(randomSafePosition('blue',false));

function isBlocked(x,z,r=.55){
 for(const o of obstacles){
  const px=Math.max(o.x-o.hx,Math.min(x,o.x+o.hx));
  const pz=Math.max(o.z-o.hz,Math.min(z,o.z+o.hz));
  if((x-px)**2+(z-pz)**2<r*r)return true;
 }
 return Math.abs(x)>87||Math.abs(z)>87;
}
function randomSafePosition(team='blue', avoidPlayer=true){
 // Every team is restricted to its own marked rectangular deployment zone.
 const isBlue=team!=='red';
 const cx=0, cz=isBlue?76:-76;
 for(let attempt=0;attempt<500;attempt++){
  const x=cx+(Math.random()-.5)*24;
  const z=cz+(Math.random()-.5)*12;
  if(isBlocked(x,z,.9))continue;
  if(avoidPlayer&&player.alive&&Math.hypot(x-player.pos.x,z-player.pos.z)<3.5)continue;
  let crowded=false;
  for(const b of bots){if(b.alive&&Math.hypot(x-b.g.position.x,z-b.g.position.z)<2.2){crowded=true;break;}}
  if(!crowded)return new THREE.Vector3(x,0,z);
 }
 // Fixed safe fallback remains inside the correct team's own rectangle.
 return new THREE.Vector3(isBlue?-10:10,0,isBlue?72:-72);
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
  if(d<dist&&d<42&&hasLOS(bot.g.position,player.pos)){best={kind:'player',pos:player.pos};dist=d;}
 }
 for(const other of bots){
  if(!other.alive||other.team===bot.team)continue;
  const d=bot.g.position.distanceTo(other.g.position);
  if(d<dist&&d<44&&hasLOS(bot.g.position,other.g.position)){best={kind:'bot',ref:other,pos:other.g.position};dist=d;}
 }
 return best;
}
function moveToward(bot,target,dt,speed){
 const p=bot.g.position, dx=target.x-p.x,dz=target.z-p.z,dist=Math.hypot(dx,dz);
 if(dist>.01){
  const nx=dx/dist,nz=dz/dist;
  // Try a direct step, then two angled alternatives to route around cover.
  const step=speed*dt;
  if(!isBlocked(p.x+nx*step,p.z+nz*step,.48))moveEntity(p,nx*step,nz*step,.48);
  else {
   const sign=bot.strafe||1;
   const ax=nx*.35+nz*.94*sign,az=nz*.35-nx*.94*sign;
   if(!isBlocked(p.x+ax*step,p.z+az*step,.48))moveEntity(p,ax*step,az*step,.48);
   else moveEntity(p,-nz*sign*step,nx*sign*step,.48);
  }
 }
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
  setTimeout(()=>{player.pos.copy(randomSafePosition('blue',false));player.hp=100;player.armor=50;player.alive=true;player.credits+=300;updateHUD();toast('Ты возродился в новой точке')},2800);
 }
}
function damageBot(bot,amount,killer='Игрок'){
 if(!bot.alive)return;
 bot.hp-=amount;
 if(bot.hp<=0){
  bot.alive=false;bot.deaths++;bot.g.visible=false;bot.respawn=4.2;
  if(bot.team==='red'){scoreBlue++;player.kills++;player.credits+=300;addFeed(`${killer} ➜ ${bot.id}`)}
  else {scoreRed++;addFeed(`${bot.id} ➜ союзник`)}
  selectSlot(1);updateHUD();renderBoard();
window.dispatchEvent(new Event('arena-ready'));
  if(scoreBlue>=10||scoreRed>=10){
   round++;scoreBlue=0;scoreRed=0;player.credits+=800;
   toast(`Раунд ${round}`);resetMatchActors();updateHUD();
  }
 }
}
function resetMatchActors(){
 bots.forEach(b=>{b.alive=false;});
 player.hp=100;player.armor=50;player.alive=true;player.pos.copy(randomSafePosition('blue',false));
 bots.forEach(b=>{b.hp=100;b.g.visible=true;b.g.position.copy(randomSafePosition(b.team,true));b.alive=true;b.state='patrol';b.target=null;b.waypoint=null;});
}
function botShoot(bot,target){
 if(bot.fire>0)return;
 const distance=bot.g.position.distanceTo(target.pos);
 bot.fire=(distance<10?.34:.58)+Math.random()*.32;
 // Bots fire controlled bursts and become less accurate while moving or at long range.
 const moving=bot.state==='flank'||bot.state==='push';
 const accuracy=THREE.MathUtils.clamp(.9-distance/72-(moving?.16:0),.28,.86);
 if(Math.random()<accuracy){
  if(target.kind==='player')damagePlayer(10+Math.random()*8,bot.id);
  else damageBot(target.ref,14+Math.random()*12,bot.id);
 }
}
function updateBot(bot,dt){
 if(!bot.alive){
  bot.respawn-=dt;
  if(bot.respawn<=0){bot.g.position.copy(randomSafePosition(bot.team,true));bot.hp=100;bot.alive=true;bot.g.visible=true;bot.state='patrol';bot.fire=.5;bot.target=null;bot.waypoint=null;}
  return;
 }
 bot.fire-=dt;bot.think-=dt;
 if(bot.think<=0){
  bot.think=.12+Math.random()*.12;
  bot.target=closestEnemy(bot);
  if(bot.target){bot.state='engage';bot.lastSeen=bot.target.pos.clone();bot.lostSight=0;}
  else if(bot.state==='engage'||bot.state==='flank'){
   bot.lostSight=(bot.lostSight||0)+.25;
   if(bot.lostSight>1.8){bot.state='push';bot.target=null;}
  }
  if(!bot.target&&(!bot.waypoint||bot.g.position.distanceTo(bot.waypoint)<2.2)){
   // Squad advances from its own end toward the centre using different lanes.
   const direction=bot.team==='blue'?-1:1;
   const lane=(bot.index%3-1)*12;
   const advance=bot.team==='blue'?(-8-Math.random()*22):(8+Math.random()*22);
   bot.waypoint=new THREE.Vector3(lane+(Math.random()-.5)*8,0,advance);
   bot.state='push';
  }
 }
 const p=bot.g.position;
 if(bot.target){
  const t=bot.target,dist=p.distanceTo(t.pos);
  bot.g.rotation.y=Math.atan2(t.pos.x-p.x,t.pos.z-p.z);
  if(bot.hp<35&&dist<13){
   // Damaged bots fall back toward friendly territory rather than standing still.
   const retreatZ=bot.team==='blue'?43:-43;
   moveToward(bot,new THREE.Vector3(p.x*.35,0,retreatZ),dt,3.8);
  }else if(dist>15){
   bot.state='push';moveToward(bot,t.pos,dt,bot.team==='blue'?3.9:3.75);
  }else if(dist<8){
   bot.state='flank';
   const angle=Math.atan2(t.pos.z-p.z,t.pos.x-p.x)+Math.PI/2*bot.strafe;
   moveEntity(p,Math.cos(angle)*2.8*dt,Math.sin(angle)*2.8*dt,.5);
   if(Math.random()<.018)bot.strafe*=-1;
  }else{
   // Short lateral repositioning keeps bots from lining up in one predictable lane.
   if(Math.random()<.025)bot.strafe*=-1;
   if(bot.state!=='hold')bot.state='engage';
   if(Math.random()<.12)moveEntity(p,Math.cos(bot.g.rotation.y+Math.PI/2)*bot.strafe*1.1*dt,Math.sin(bot.g.rotation.y+Math.PI/2)*bot.strafe*1.1*dt,.5);
  }
  if(dist<34&&hasLOS(p,t.pos))botShoot(bot,t);
  else if(dist<38){
   bot.state='flank';
   const side=new THREE.Vector3(t.pos.x-p.x,0,t.pos.z-p.z).normalize();
   const flank=new THREE.Vector3(p.x+side.z*bot.strafe*7,0,p.z-side.x*bot.strafe*7);
   moveToward(bot,flank,dt,3.1);
  }
 }else if(bot.waypoint){
  moveToward(bot,bot.waypoint,dt,2.25);
  bot.g.rotation.y=Math.atan2(bot.waypoint.x-p.x,bot.waypoint.z-p.z);
 }
}
function updatePlayer(dt){
 if(!player.alive)return;
 if(shopOpen||tabOpen){camera.position.set(player.pos.x,1.68,player.pos.z);camera.rotation.set(player.pitch,player.yaw,0,'YXZ');return;}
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
 P250:{price:0,mag:13,reserve:52,damage:34,delay:.32,reload:1.25,spread:.012,desc:'Пистолет · второй слот'},
 AKR:{price:2700,mag:30,reserve:90,damage:27,delay:.105,reload:1.8,spread:.025,desc:'Автомат · основной слот'},
 M4:{price:3100,mag:30,reserve:90,damage:24,delay:.09,reload:1.7,spread:.019,desc:'Автомат · основной слот'},
 AWP:{price:4750,mag:5,reserve:20,damage:100,delay:1.15,reload:2.2,spread:.002,desc:'Снайперская винтовка'},
 SMG:{price:1500,mag:32,reserve:96,damage:19,delay:.075,reload:1.55,spread:.035,desc:'ПП · основной слот'},
 KNIFE:{price:0,mag:0,reserve:0,damage:65,delay:.55,reload:0,spread:0,desc:'Нож · ближний бой'}
};
let primaryWeapon='AKR',currentSlot=1,currentWeapon='AKR';
let ammo=30,reserve=90,pistolAmmo=13,pistolReserve=52,lastShot=0,reloading=false;
const shopItems=['AKR','M4','AWP','SMG'];
function selectSlot(slot){
 if(![1,2,3].includes(slot))return;
 currentSlot=slot;currentWeapon=slot===1?primaryWeapon:slot===2?'P250':'KNIFE';
 if(slot===1){ammo=ammoByWeapon[primaryWeapon].ammo;reserve=ammoByWeapon[primaryWeapon].reserve;}
 if(slot===2){ammo=pistolAmmo;reserve=pistolReserve;}
 reloading=false;buildViewWeapon(currentWeapon);$('#weaponName').textContent=currentWeapon;updateHUD();
}
const ammoByWeapon={AKR:{ammo:30,reserve:90},M4:{ammo:30,reserve:90},AWP:{ammo:5,reserve:20},SMG:{ammo:32,reserve:96}};
function setWeapon(name){
 primaryWeapon=name;
 if(currentSlot===1){currentWeapon=name;ammo=ammoByWeapon[name].ammo;reserve=ammoByWeapon[name].reserve;buildViewWeapon(currentWeapon);}
 $('#weaponName').textContent=currentWeapon;updateHUD();toast(`${name} куплен · слот 1`);
}
function updateHUD(){
 $('#health').textContent=Math.ceil(player.hp);$('#armor').textContent=Math.ceil(player.armor);
 $('#credits').textContent=player.credits;$('#shopCredits').textContent=player.credits;
 $('#ammo').textContent=currentSlot===3?'—':ammo;$('#reserve').textContent=currentSlot===3?'—':reserve;
 $('#blueScore').textContent=scoreBlue;$('#redScore').textContent=scoreRed;
 $('#weaponName').textContent=`${currentSlot} · ${currentWeapon}`;
 $('#weaponHint').textContent=currentSlot===3?'ЛКМ — удар ножом · 1/2/3 — смена': 'ЛКМ — огонь · R — перезарядка · 1/2/3 — смена';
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
 if(currentSlot===3||reloading||ammo===weapons[currentWeapon].mag||reserve<=0||!player.alive)return;
 reloading=true;toast('Перезарядка…');
 const w=weapons[currentWeapon],slot=currentSlot;
 setTimeout(()=>{
  if(slot===1&&currentWeapon!=='KNIFE'){const state=ammoByWeapon[primaryWeapon],take=Math.min(w.mag-ammo,state.reserve);ammo+=take;state.ammo=ammo;state.reserve-=take;reserve=state.reserve;}
  else if(slot===2){const take=Math.min(w.mag-pistolAmmo,pistolReserve);pistolAmmo+=take;pistolReserve-=take;ammo=pistolAmmo;reserve=pistolReserve;}
  reloading=false;updateHUD();toast('Готово');
 },w.reload*1000);
}
function playerShoot(){
 if(!locked||shopOpen||!player.alive||reloading)return;
 const w=weapons[currentWeapon],now=performance.now()/1000;
 if(now-lastShot<w.delay)return;lastShot=now;
 if(currentSlot===3){
  const candidates=bots.filter(b=>b.alive&&b.team==='red'&&b.g.position.distanceTo(player.pos)<2.7);
  if(candidates.length){candidates.sort((a,b)=>a.g.position.distanceTo(player.pos)-b.g.position.distanceTo(player.pos));damageBot(candidates[0],w.damage,'Игрок · нож');$('#hitmarker').classList.add('show');setTimeout(()=>$('#hitmarker').classList.remove('show'),100);}
  return;
 }
 if(ammo<=0){toast('Нажми R — нет патронов');return;}
 ammo--;
 if(currentSlot===1){ammoByWeapon[primaryWeapon].ammo=ammo;}
 else {pistolAmmo=ammo;}
 updateHUD();camera.updateMatrixWorld(true);
 raycaster.setFromCamera(new THREE.Vector2((Math.random()-.5)*w.spread,(Math.random()-.5)*w.spread),camera);
 const targets=[];
 bots.forEach(b=>{if(b.alive&&b.team==='red'){b.g.traverse(o=>{if(o.isMesh)targets.push(o)})}});
 raycaster.far=90;const hit=raycaster.intersectObjects(targets,false)[0];
 if(hit){const bot=bots.find(b=>b.team==='red'&&b.alive&&b.g.getObjectById(hit.object.id));if(bot){$('#hitmarker').classList.remove('show');void $('#hitmarker').offsetWidth;$('#hitmarker').classList.add('show');damageBot(bot,w.damage);}}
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
 if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','Space'].includes(e.code))e.preventDefault();
 key[e.code]=true;
 if(e.code==='KeyR'&&!e.repeat)reload();
 if(e.code==='Digit1'&&!e.repeat)selectSlot(1);
 if(e.code==='Digit2'&&!e.repeat)selectSlot(2);
 if(e.code==='Digit3'&&!e.repeat)selectSlot(3);
 if(e.code==='KeyB'&&!e.repeat){if(shopOpen)closeShop();else openShop();}
 if(e.code==='Tab'){e.preventDefault();toggleBoard(true);}
});
document.addEventListener('keyup',e=>{key[e.code]=false;if(e.code==='Tab')toggleBoard(false)});
document.addEventListener('mousemove',e=>{if(!locked)return;player.yaw-=e.movementX*.0022;player.pitch=THREE.MathUtils.clamp(player.pitch-e.movementY*.0022,-1.25,1.25)});
document.addEventListener('mousedown',e=>{if(e.button===0)playerShoot()});
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===canvas});
canvas.addEventListener('click',()=>{if(started&&!locked&&!shopOpen)canvas.requestPointerLock()});
$('#play').onclick=()=>{
 if(!renderer || !scene || !camera){toast('Игра ещё загружается');return;}
 started=true;
 updatePlayer(0);
 $('#start').classList.add('hidden');
 canvas.requestPointerLock();
 toast('Матч начался · Уничтожь 10 противников');
};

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
selectSlot(1);updateHUD();renderBoard();
window.dispatchEvent(new Event('arena-ready'));
