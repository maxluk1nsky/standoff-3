(()=>{'use strict';
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
const $=id=>document.getElementById(id);
let W=0,H=0,scale=1,world={w:1600,h:1000},camera={x:0,y:0};
const map=[
 {x:0,y:0,w:1600,h:45},{x:0,y:955,w:1600,h:45},{x:0,y:0,w:45,h:1000},{x:1555,y:0,w:45,h:1000},
 // perimeter structures and lanes
 {x:250,y:170,w:260,h:65},{x:250,y:170,w:65,h:210},{x:445,y:170,w:65,h:210},
 {x:1090,y:170,w:260,h:65},{x:1090,y:170,w:65,h:210},{x:1285,y:170,w:65,h:210},
 {x:250,y:765,w:260,h:65},{x:250,y:620,w:65,h:210},{x:445,y:620,w:65,h:210},
 {x:1090,y:765,w:260,h:65},{x:1090,y:620,w:65,h:210},{x:1285,y:620,w:65,h:210},
 {x:690,y:310,w:220,h:70},{x:690,y:620,w:220,h:70},
 {x:580,y:455,w:120,h:90},{x:900,y:455,w:120,h:90},
 {x:760,y:440,w:80,h:120}
];
let players=[],shots=[],keys={},mouse={x:0,y:0,down:false},running=false,last=0,blue=0,red=0,credits=500,ammo=12,reserve=48,maxAmmo=12,reloading=false,dead=false,respawnTimer=0,round=1,matchOver=false,upgrade={shield:0,quick:1},damageFlash=0;
const names=['ТЫ','Вихрь','Пиксель','Комета','Лис'];const redNames=['Тень','Искра','Радар','Нова','Шторм'];
function resize(){const dpr=Math.min(devicePixelRatio||1,2);W=canvas.clientWidth;H=canvas.clientHeight;canvas.width=Math.floor(W*dpr);canvas.height=Math.floor(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);scale=Math.min(W/1000,H/650);if(!players.length){}}
window.addEventListener('resize',resize);resize();
function wallAt(x,y,r=14){return map.some(m=>x+r>m.x&&x-r<m.x+m.w&&y+r>m.y&&y-r<m.y+m.h)}
function freeSpot(x,y,r=16){return !wallAt(x,y,r)}
function move(p,dx,dy){let nx=p.x+dx,ny=p.y+dy;if(freeSpot(nx,p.y,p.r))p.x=nx;if(freeSpot(p.x,ny,p.r))p.y=ny;p.x=Math.max(60,Math.min(world.w-60,p.x));p.y=Math.max(60,Math.min(world.h-60,p.y))}
function makePlayer(team,i){let spots=team===0?[[150,500],[230,430],[220,570],[320,350],[320,650]]:[[1450,500],[1370,430],[1380,570],[1280,350],[1280,650]];let [x,y]=spots[i];return {id:team+'-'+i,team,i,name:team===0?names[i]:redNames[i],x,y,r:15,hp:100,maxHp:100,alive:true,angle:team===0?0:Math.PI,cd:0,respawn:0,score:0,bot:i!==0,moveT:0,avatar:['✦','◆','●','▲','✧'][i]}}
function reset(){players=[];for(let t=0;t<2;t++)for(let i=0;i<5;i++)players.push(makePlayer(t,i));shots=[];blue=red=0;round=1;ammo=maxAmmo;reserve=48;dead=false;matchOver=false;updateHud()}
function start(){reset();running=true;$('start-screen').classList.add('hidden');$('end-screen').classList.add('hidden');$('death-screen').classList.add('hidden');last=performance.now();requestAnimationFrame(loop)}
$('start').onclick=start;$('again').onclick=()=>{reset();start()};
function notify(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(notify.t);notify.t=setTimeout(()=>$('toast').classList.remove('show'),1400)}
function updateHud(){ $('blue-score').textContent=blue;$('red-score').textContent=red;$('ammo').textContent=ammo;$('reserve').textContent=reserve;$('health').textContent=players[0]?.hp??100;$('health-fill').style.width=(players[0]?.hp??100)+'%';$('credits').textContent=credits;
 for(let t=0;t<2;t++){let el=$(t===0?'blue-players':'red-players');el.innerHTML='';players.filter(p=>p.team===t).forEach(p=>{let a=document.createElement('span');a.className='avatar'+(!p.alive?' dead':'')+(p.team===0&&p.i===0?' me':'');a.textContent=p.alive?p.avatar:'☠';a.title=p.name+(p.alive?'':' — выбыл');el.append(a)})}
 $('round-status').textContent=`РАУНД ${round} · ${blue===red?'НИЧЬЯ':blue>red?'СИНИЕ ВПЕРЕДИ':'КРАСНЫЕ ВПЕРЕДИ'}`}
function shoot(p,angle){if(!p.alive||p.cd>0)return;if(p.team===0&&p.i===0){if(reloading||ammo<=0){if(ammo<=0)reload();return}ammo--;updateHud()}p.cd=p.team===0&&p.i===0?.24:.65+Math.random()*.4;shots.push({x:p.x+Math.cos(angle)*20,y:p.y+Math.sin(angle)*20,vx:Math.cos(angle)*570,vy:Math.sin(angle)*570,team:p.team,life:1.2,owner:p})}
function reload(){if(reloading||ammo===maxAmmo||reserve<=0||dead)return;reloading=true;notify('Перезарядка…');setTimeout(()=>{let n=Math.min(maxAmmo-ammo,reserve);ammo+=n;reserve-=n;reloading=false;updateHud()},upgrade.quick?950:1600)}
$('reload').onclick=reload;window.addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(e.key.toLowerCase()==='r')reload();if(e.key.toLowerCase()==='b')toggleShop(true);if(e.key===' '){e.preventDefault();mouse.down=true}});window.addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;if(e.key===' ')mouse.down=false});
canvas.addEventListener('mousemove',e=>{let r=canvas.getBoundingClientRect();mouse.x=e.clientX-r.left;mouse.y=e.clientY-r.top});canvas.addEventListener('mousedown',e=>{if(e.button===0)mouse.down=true});window.addEventListener('mouseup',()=>mouse.down=false);canvas.addEventListener('contextmenu',e=>e.preventDefault());
function toggleShop(v){$('shop').classList.toggle('hidden',!v);if(v)mouse.down=false}
$('shop-open').onclick=()=>toggleShop(true);$('shop-close').onclick=()=>toggleShop(false);$('shop').addEventListener('click',e=>{let b=e.target.closest('[data-buy]');if(!b)return;let k=b.dataset.buy;if(k==='starter'){notify('Бластер экипирован');toggleShop(false);return}let cost={double:250,shield:200,quick:150}[k];if(credits<cost){notify('Недостаточно очков');return}credits-=cost;if(k==='double'){maxAmmo=18;ammo=Math.min(maxAmmo,ammo+6);$('weapon-name').textContent='Двойной импульс'}if(k==='shield'){upgrade.shield+=25;players[0].maxHp+=25;players[0].hp=Math.min(players[0].maxHp,players[0].hp+25)}if(k==='quick')upgrade.quick=1;updateHud();notify('Улучшение приобретено');toggleShop(false)});
function targetFor(p){let enemies=players.filter(q=>q.team!==p.team&&q.alive);let best=null,bd=Infinity;for(let q of enemies){let d=Math.hypot(q.x-p.x,q.y-p.y);if(d<bd){bd=d;best=q}}return best}
function botAI(p,dt){if(!p.alive)return;let target=targetFor(p);if(!target)return;let dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy);p.angle=Math.atan2(dy,dx);p.moveT-=dt;
 if(d>260){let speed=105*dt;move(p,dx/d*speed,dy/d*speed)}else if(d<145){move(p,-dx/d*75*dt,-dy/d*75*dt)}else if(p.moveT<=0){p.strafe=(Math.random()-.5)*2;p.moveT=.8+Math.random()*1.5}else{move(p,Math.cos(p.angle+Math.PI/2)*p.strafe*50*dt,Math.sin(p.angle+Math.PI/2)*p.strafe*50*dt)}
 if(d<470&&p.cd<=0&&Math.random()<.045)shoot(p,p.angle+(Math.random()-.5)*.12)}
function hitPlayer(p,shot){if(!p.alive||p.team===shot.team)return;p.hp-=shot.owner.team===0&&shot.owner.i===0?28:18;if(p.hp<=0){p.hp=0;p.alive=false;p.respawn=4;if(p.team===0){dead=true;respawnTimer=3;$('death-screen').classList.remove('hidden');$('respawn-count').textContent='3';let n=3;let timer=setInterval(()=>{n--;$('respawn-count').textContent=n;if(n<=0){clearInterval(timer);$('death-screen').classList.add('hidden');respawn(p)}},1000)}else{if(p.team===0)red++;else blue++;credits+=50;if(blue>=10||red>=10)finish()}updateHud()}}
function respawn(p){p.alive=true;p.hp=p.maxHp;p.x=p.team===0?170:1430;p.y=500+(Math.random()-.5)*250;if(p.i===0){dead=false;ammo=Math.min(ammo,maxAmmo);updateHud()} }
function finish(){matchOver=true;running=false;$('winner').textContent=blue>red?'ПОБЕДА СИНИХ':'ПОБЕДА КРАСНЫХ';$('final-score').textContent=`Синие ${blue} : ${red} Красные`;$('end-screen').classList.remove('hidden')}
function drawMap(){ctx.fillStyle='#b9a17c';ctx.fillRect(0,0,world.w,world.h);
 // sandstone tile pattern
 for(let y=55;y<world.h-45;y+=70)for(let x=55;x<world.w-45;x+=90){ctx.fillStyle=((x/90+y/70)|0)%2?'#b59c76':'#bda681';ctx.fillRect(x,y,84,64)}
 // decorative lanes
 ctx.fillStyle='#a58c68';ctx.fillRect(45,470,1510,60);ctx.fillRect(770,45,60,910);
 for(let m of map){ctx.fillStyle='#6b6255';ctx.fillRect(m.x,m.y,m.w,m.h);ctx.fillStyle='#d5c19a';ctx.fillRect(m.x+5,m.y+5,m.w-10,m.h-10);ctx.fillStyle='#c1ab84';ctx.fillRect(m.x+10,m.y+10,m.w-20,7);ctx.fillStyle='#89765c';ctx.fillRect(m.x+10,m.y+m.h-15,m.w-20,5)}
 // crates and planters
 for(let [x,y] of [[560,250],[1040,250],[560,700],[1040,700],[740,220],[860,780]]){ctx.fillStyle='#715b42';ctx.fillRect(x,y,55,48);ctx.strokeStyle='#d4b68a';ctx.lineWidth=4;ctx.strokeRect(x+4,y+4,47,40);ctx.beginPath();ctx.moveTo(x+5,y+5);ctx.lineTo(x+50,y+43);ctx.moveTo(x+50,y+5);ctx.lineTo(x+5,y+43);ctx.stroke()}
}
function drawPlayer(p){if(!p.alive)return;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.fillStyle=p.team===0?'#267db0':'#b84d49';ctx.beginPath();ctx.arc(0,0,p.r,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#f4e7ca';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#e8dfcb';ctx.fillRect(3,-5,22,10);ctx.fillStyle='#192329';ctx.fillRect(9,-3,15,6);ctx.restore();ctx.fillStyle='#1c272b';ctx.fillRect(p.x-18,p.y-27,36,5);ctx.fillStyle=p.team===0?'#61d5ff':'#ff7770';ctx.fillRect(p.x-18,p.y-27,36*(p.hp/p.maxHp),5);ctx.fillStyle='#fff';ctx.font='10px Arial';ctx.textAlign='center';ctx.fillText(p.name,p.x,p.y-33)}
function render(){let me=players[0];if(!me)return;camera.x=Math.max(0,Math.min(world.w-W/scale,me.x-W/(2*scale)));camera.y=Math.max(0,Math.min(world.h-H/scale,me.y-H/(2*scale)));ctx.save();ctx.scale(scale,scale);ctx.translate(-camera.x,-camera.y);drawMap();for(let s of shots){ctx.fillStyle=s.team===0?'#72edff':'#ff9b72';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=12;ctx.beginPath();ctx.arc(s.x,s.y,5,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0}players.forEach(drawPlayer);ctx.restore();if(damageFlash>0){ctx.fillStyle=`rgba(255,60,60,${damageFlash*.12})`;ctx.fillRect(0,0,W,H)}}
function update(dt){if(!running||matchOver)return;let me=players[0];players.forEach(p=>{if(p.cd>0)p.cd-=dt;if(p.bot)botAI(p,dt)});if(me.alive){let dx=(keys.d?1:0)-(keys.a?1:0),dy=(keys.s?1:0)-(keys.w?1:0);let l=Math.hypot(dx,dy)||1;move(me,dx/l*210*dt,dy/l*210*dt);let wx=mouse.x/scale+camera.x,wy=mouse.y/scale+camera.y;me.angle=Math.atan2(wy-me.y,wx-me.x);if(mouse.down)shoot(me,me.angle)}
 for(let s of shots){s.x+=s.vx*dt;s.y+=s.vy*dt;s.life-=dt;if(wallAt(s.x,s.y,4))s.life=0;for(let p of players){if(p.alive&&p.team!==s.team&&Math.hypot(p.x-s.x,p.y-s.y)<p.r+5){hitPlayer(p,s);s.life=0;break}}}shots=shots.filter(s=>s.life>0);if(damageFlash>0)damageFlash-=dt}
function loop(t){if(!running)return;let dt=Math.min((t-last)/1000,.04);last=t;update(dt);render();requestAnimationFrame(loop)}
// Touch controls: left half movement pad, right half fires toward touch point.
let touchStart=null;canvas.addEventListener('touchstart',e=>{e.preventDefault();for(let t of e.changedTouches){let r=canvas.getBoundingClientRect(),x=t.clientX-r.left,y=t.clientY-r.top;if(x<W*.45)touchStart={id:t.identifier,x,y,ox:x,oy:y};else{mouse.x=x;mouse.y=y;mouse.down=true}}},{passive:false});
canvas.addEventListener('touchmove',e=>{e.preventDefault();for(let t of e.changedTouches)if(touchStart&&t.identifier===touchStart.id){let r=canvas.getBoundingClientRect();let dx=t.clientX-r.left-touchStart.ox,dy=t.clientY-r.top-touchStart.oy;keys.w=dy< -12;keys.s=dy>12;keys.a=dx< -12;keys.d=dx>12}},{passive:false});
canvas.addEventListener('touchend',e=>{for(let t of e.changedTouches){if(touchStart&&t.identifier===touchStart.id){touchStart=null;keys.w=keys.a=keys.s=keys.d=false}else mouse.down=false}});
updateHud();
})();