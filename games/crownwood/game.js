import * as T from './vendor/three.module.js';
import {Game,BUILDINGS,MAX_WAVES,SAVE_KEY,distance} from './core.mjs';

const $=id=>document.getElementById(id);
const canvas=$('world');
let renderer;
try {renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});}
catch(e){$('error').hidden=false;$('loading').remove();throw e;}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0x83a88a);
const scene=new T.Scene();scene.fog=new T.Fog(0x83a88a,48,100);
const camera=new T.OrthographicCamera(-20,20,20,-20,.1,150);
const hemi=new T.HemisphereLight(0xfff8d7,0x3c725a,2.4);scene.add(hemi);
const sun=new T.DirectionalLight(0xffe6ae,3.2);sun.position.set(-16,30,-12);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-27,right:27,top:30,bottom:-30,near:1,far:90});
sun.shadow.bias=-.0006;sun.shadow.normalBias=.04;scene.add(sun);scene.add(sun.target);
const mats=new Map(),geoms=new Map();
function mat(color){if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:1,flatShading:true}));return mats.get(color);}
function box(w,h,d,color,x=0,y=0,z=0,parent=scene){
  const key=`b${w},${h},${d}`;if(!geoms.has(key))geoms.set(key,new T.BoxGeometry(w,h,d));
  const mesh=new T.Mesh(geoms.get(key),mat(color));mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function cylinder(r1,r2,h,n,color,x=0,y=0,z=0,parent=scene){
  const key=`c${r1},${r2},${h},${n}`;if(!geoms.has(key))geoms.set(key,new T.CylinderGeometry(r1,r2,h,n));
  const mesh=new T.Mesh(geoms.get(key),mat(color));mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function sphere(r,color,x,y,z,parent=scene){
  const key=`s${r}`;if(!geoms.has(key))geoms.set(key,new T.IcosahedronGeometry(r,0));
  const mesh=new T.Mesh(geoms.get(key),mat(color));mesh.position.set(x,y,z);mesh.castShadow=true;parent.add(mesh);return mesh;
}
function group(x=0,z=0){const g=new T.Group();g.position.set(x,0,z);scene.add(g);return g;}
let seed=21983;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
const ground=box(130,.6,130,0x689c72,0,-.35,0);ground.receiveShadow=true;
// A broad winding road made from a flat ribbon, never a texture download.
function road(points,width,color){
  const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,.015,z)));
  const vertices=[],indices=[],n=100;
  for(let i=0;i<=n;i++){
    const p=curve.getPoint(i/n),d=curve.getTangent(i/n),normal=new T.Vector3(-d.z,0,d.x).multiplyScalar(width/2);
    vertices.push(p.x+normal.x,.022,p.z+normal.z,p.x-normal.x,.022,p.z-normal.z);
    if(i<n){const j=i*2;indices.push(j,j+2,j+1,j+1,j+2,j+3);}
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);geometry.computeVertexNormals();
  const m=new T.Mesh(geometry,mat(color));m.receiveShadow=true;scene.add(m);
}
road([[0,28],[0,15],[0,5],[1,-5],[-3,-14],[0,-25],[2,-43]],5,0xd7b985);
road([[-18,9],[-8,9],[0,8],[9,4],[19,4]],3,0xd7b985);
road([[-15,-1],[-6,-1],[0,-3]],2.5,0xd7b985);
function tree(x,z,s=1){
  const g=group(x,z);g.scale.setScalar(s);
  cylinder(.16,.25,1.5,5,0x78563a,0,.7,0,g);
  cylinder(0,1.35,2.4,6,0x356a50,0,2,0,g);
  cylinder(0,1.07,2.1,6,0x417c58,0,2.9,0,g);
  cylinder(0,.78,1.9,6,0x518963,0,3.7,0,g);
}
for(let i=0;i<80;i++){
  const x=(rand()-.5)*68,z=rand()*85-55;
  if(Math.abs(x)>14 || (Math.abs(x)>9&&z<-6) || z>23)tree(x,z,.65+rand()*.65);
}
for(let i=0;i<75;i++){
  const x=(rand()-.5)*54,z=rand()*70-40;
  if(Math.abs(x)<4||Math.abs(x)<11&&z>0)continue;
  const rock=sphere(.35+rand()*.5,[0x8c9990,0x9ca49a,0x798e83][i%3],x,.3,z);rock.scale.y=.7;rock.rotation.set(rand(),rand(),rand());
}
// Low cliff faces frame the playable clearing.
for(const side of [-1,1])for(let i=0;i<10;i++){
  const h=3+rand()*5,x=side*(21+rand()*3),z=-35+i*6;
  const m=box(6,h,7,[0x637c6c,0x6a8071,0x597261][i%3],x,h/2-.1,z);m.rotation.y=rand()*.3;
  const top=box(6.1,.4,7.1,0x65976b,x,h,z);top.rotation.y=m.rotation.y;
}
// Tiny foliage clumps, instanced to keep the mobile draw count small.
const grass=new T.InstancedMesh(new T.ConeGeometry(.10,.3,3),mat(0x538e60),420);
const dummy=new T.Object3D();
for(let i=0;i<420;i++){
  let x=(rand()-.5)*42,z=rand()*64-37;if(Math.abs(x)<3)x+=6;
  dummy.position.set(x,.12,z);dummy.rotation.y=rand()*6.28;dummy.scale.setScalar(.6+rand());dummy.updateMatrix();grass.setMatrixAt(i,dummy.matrix);
}scene.add(grass);
function fence(x,z,length){
  const g=group(x,z);
  for(let i=0;i<length;i++){
    const h=1.6+(i%3)*.10;
    cylinder(.14,.20,h,5,i%2?0x9c7048:0x8a603e,i*.43,h/2,0,g);
    cylinder(0,.14,.4,5,0xba8a5a,i*.43,h+.18,0,g);
  }
  box(length*.43,.13,.15,0x6b4c37,length*.215-.2,.65,.14,g);
  box(length*.43,.13,.15,0x6b4c37,length*.215-.2,1.25,.14,g);
}
fence(-14,6,25);fence(3.7,6,25);fence(-14,18,12);fence(9,18,12);
function banner(x,z,parent=scene){
  cylinder(.04,.04,3.4,5,0xdec89b,x,1.7,z,parent);
  const f=box(.8,1.18,.06,0x315e86,x+.4,2.7,z,parent);
  box(.08,.75,.07,0xe9c46c,x+.4,2.7,z+.04,parent);return f;
}
banner(-3.5,6);banner(3.4,6);
function roof(x,y,z,w,d,parent=scene){
  // Triangular prism with its ridge along z.
  const shape=new T.Shape();shape.moveTo(-w/2,0);shape.lineTo(0,w*.5);shape.lineTo(w/2,0);shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false});geo.translate(x,y,z-d/2);
  const m=new T.Mesh(geo,mat(0x315575));m.castShadow=true;parent.add(m);
  for(let i=0;i<6;i++){
    for(const side of [-1,1]){const beam=box(w*.73,.065,.09,0x466e8a,x+side*w*.25,y+w*.25,z-d/2+i*d/5,parent);beam.rotation.z=side*-.785;}
  }
}
function keep(){
  const g=group(0,19);
  box(6,.35,5,0x8d9982,0,.18,0,g);box(4,3.5,3.5,0xd8d1b3,0,1.9,0,g);
  box(4.2,.25,3.7,0xaaa88d,0,3.7,0,g);roof(0,3.8,0,4.8,4.2,g);
  box(1.05,1.65,.14,0x594e3c,0,1.0,1.82,g);box(.10,1.65,.15,0x9e865a,0,1,1.83,g);
  for(const x of [-2.4,2.4]){
    cylinder(.9,1,3.6,8,0xcac6a9,x,1.9,.9,g);cylinder(0,1.2,2,8,0x375c78,x,4.6,.9,g);
    for(let i=0;i<6;i++){const a=i/6*6.28;box(.32,.45,.32,0xcac6a9,x+Math.cos(a)*.8,3.8,.9+Math.sin(a)*.8,g);}
    box(.22,.7,.07,0x404c45,x,2.8,1.8,g);
  }
  banner(0,-.4,g);sphere(.16,0xedc56d,0,6.6,-.4,g);
}keep();
function cottage(x,z,type){
  const g=group(x,z);box(3.4,.2,3.6,0x9b9472,0,.1,0,g);box(2.6,1.8,2.7,0xc6b58c,0,1.05,0,g);
  for(const a of [-1.25,1.25])for(const b of [-1.35,1.35])box(.18,2,.18,0x775436,a,1.15,b,g);
  box(.8,1.35,.12,0x624b33,0,.8,1.4,g);roof(0,2,0,3.5,3.4,g);
  if(type==='forge'){
    box(.55,2.5,.65,0x817e69,1,2.5,-.6,g);sphere(.24,0xf5ab53,.5,.5,1.6,g);box(.8,.3,.45,0x575d53,-.8,.7,1.7,g);
  }else banner(-1.7,1.4,g);
  return g;
}
cottage(-9.7,9,'barracks');cottage(-10.7,-1,'forge');
const tower=group(7,0);
function buildTower(level){
  tower.clear();if(!level){for(const x of [-.65,.65])for(const z of [-.65,.65])box(.15,.55,.15,0x90744c,x,.3,z,tower);return;}
  const h=2.8+level*.5;
  for(const x of [-.7,.7])for(const z of [-.7,.7])box(.25,h,.25,0x7d593a,x,h/2,z,tower);
  const a=box(.18,h*1.1,.18,0x9b7649,0,h/2,.7,tower);a.rotation.z=.4;
  const b=box(.18,h*1.1,.18,0x9b7649,0,h/2,-.7,tower);b.rotation.z=-.4;
  box(2,.22,2,0xaa8452,0,h,0,tower);box(2,.65,.12,0x856341,0,h+.35,-.95,tower);
  box(.12,.65,2,0x856341,-.95,h+.35,0,tower);box(.12,.65,2,0x856341,.95,h+.35,0,tower);
  const archer=character('ally');archer.position.y=h+.1;tower.add(archer);banner(.85,.4,tower);
}buildTower(0);
function character(type){
  const g=new T.Group(),body=new T.Group();g.add(body);g.userData.body=body;
  const enemy=type==='enemy',hero=type==='hero';
  const cloth=enemy?0xae4d42:hero?0x315e90:0x48799a,skin=0xe6bc8c,metal=enemy?0x854d45:0x849da4;
  const left=box(.23,.44,.28,0x4e5143,-.17,.23,0,body),right=box(.23,.44,.28,0x4e5143,.17,.23,0,body);
  g.userData.legs=[left,right];box(.58,.55,.35,cloth,0,.73,0,body);box(.62,.10,.39,0x8a6f42,0,.53,0,body);
  sphere(.34,skin,0,1.21,.015,body);
  if(enemy){
    cylinder(.35,.34,.34,7,0xaf5045,0,1.4,0,body);box(.46,.22,.07,0x573e38,0,1.29,.29,body);
    box(.1,.45,.27,0xd96d50,0,1.75,-.08,body);
  }else{
    sphere(.34,hero?0x6d5638:0x4c4a3b,0,1.38,-.045,body);
    box(.47,.09,.13,skin,0,1.3,.27,body);
    for(const x of [-.11,.11])box(.045,.065,.025,0x28362e,x,1.25,.324,body);
  }
  for(const x of [-.4,.4]){
    const arm=box(.19,.42,.23,hero?metal:skin,x,.78,.06,body);arm.rotation.z=x>0?-.2:.2;
  }
  if(hero){
    cylinder(.35,.33,.15,6,0xe8b84f,0,1.64,0,body);
    for(let i=0;i<5;i++){const a=i/5*6.28;box(.13,.21,.13,0xffd66b,Math.cos(a)*.27,1.80,Math.sin(a)*.27,body);}
    const cape=box(.63,.7,.08,0x28507b,0,.8,-.25,body);cape.rotation.x=-.14;
    const sword=box(.09,.85,.07,0xd0ece8,.5,.85,.3,body);sword.rotation.x=-.6;
    box(.3,.08,.08,0xe3bc63,.5,.6,.44,body);
  }else if(enemy){
    const sword=box(.10,.7,.08,0xb6bdb0,.48,.65,.27,body);sword.rotation.x=-.5;
    cylinder(.32,.32,.10,6,0x91453b,-.51,.85,.08,body).rotation.z=Math.PI/2;
  }else{
    const arc=new T.EllipseCurve(0,0,.25,.46,-1.3,1.3,false,0);
    const geo=new T.BufferGeometry().setFromPoints(arc.getPoints(8).map(p=>new T.Vector3(p.x+.36,p.y+.85,.25)));
    body.add(new T.Line(geo,new T.LineBasicMaterial({color:0xddbc7a})));
    box(.035,.76,.035,0xe9e0bc,.425,.85,.25,body);
    box(.2,.48,.2,0x665c3b,0,.75,-.3,body);
  }
  const shadow=new T.Mesh(new T.CircleGeometry(.46,12),new T.MeshBasicMaterial({color:0x203e2a,transparent:true,opacity:.16,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.045;g.add(shadow);
  return g;
}
const hero=character('hero');hero.scale.setScalar(1.12);scene.add(hero);
const ring=new T.Mesh(new T.RingGeometry(3.45,3.49,80),new T.MeshBasicMaterial({color:0xf9eed2,transparent:true,opacity:.65,depthWrite:false}));
ring.rotation.x=-Math.PI/2;ring.position.y=.06;scene.add(ring);
const padMeshes=new Map();
function makePad(b){
  const c=document.createElement('canvas');c.width=256;c.height=256;
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(3.5,3.5),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
  mesh.rotation.x=-Math.PI/2;mesh.position.set(b.x,.065,b.z);scene.add(mesh);
  padMeshes.set(b.id,{mesh,canvas:c,tex,key:''});
}
BUILDINGS.forEach(makePad);
function drawPad(b){
  const p=padMeshes.get(b.id),available=game.available(b),paid=game.deposit.id===b.id?game.deposit.paid:0;
  const cost=game.cost(b),key=`${available}-${cost}-${paid}-${game.gold>=cost-paid}`;if(p.key===key)return;p.key=key;
  const ctx=p.canvas.getContext('2d');ctx.clearRect(0,0,256,256);
  ctx.fillStyle=available?'#234b3de0':'#29473590';ctx.beginPath();ctx.roundRect(8,8,240,240,24);ctx.fill();
  ctx.setLineDash([22,13]);ctx.lineWidth=5;ctx.strokeStyle=available?'#d9d4aaa0':'#b7d4a044';ctx.stroke();ctx.setLineDash([]);
  if(available){ctx.fillStyle='#edc56d30';ctx.fillRect(22,211,212*(paid/cost),15);}
  ctx.fillStyle=available?'#fff5d5':'#b0c49f';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold 54px Georgia';ctx.fillText(b.id==='recruit'?'⚑':b.id==='tower'?'♜':b.id==='forge'?'⚒':'✚',128,80);
  ctx.font='bold 24px system-ui';ctx.fillText(available?b.name.toUpperCase():'COMPLETO',128,139);
  ctx.fillStyle=game.gold>=cost-paid?'#f7d17c':'#d7c6a5';ctx.font='bold 37px system-ui';ctx.fillText(available?`● ${cost-paid}`:'✓',128,184);p.tex.needsUpdate=true;
}
let game=new Game(),started=false,paused=false,menuOpen=true,saved=null,animTime=0,last=0,announceTimer=0;
try{saved=JSON.parse(localStorage.getItem(SAVE_KEY));if(saved?.version===1)$('continue').hidden=false;}catch{}
const enemyModels=new Map(),allyModels=new Map(),coinModels=new Map(),arrowModels=new Map();
const particles=[];const particleGeo=new T.BoxGeometry(.13,.13,.13);
function burst(x,z,color,count=9){
  for(let i=0;i<count;i++){
    const m=new T.Mesh(particleGeo,mat(color));m.position.set(x,.7,z);scene.add(m);
    particles.push({m,vx:(Math.random()-.5)*5,vy:2+Math.random()*4,vz:(Math.random()-.5)*5,life:.5+Math.random()*.4});
  }
}
function announce(message){$('announcement').textContent=message;$('announcement').classList.add('show');announceTimer=3.2;}
let audio=null,sound=false;
function beep(type){
  if(!sound)return;
  try{
    audio??=new (window.AudioContext||window.webkitAudioContext)();
    const o=audio.createOscillator(),gain=audio.createGain();o.connect(gain);gain.connect(audio.destination);
    o.type=type==='shoot'?'triangle':'sine';o.frequency.setValueAtTime(type==='coin'?980:type==='build'?520:type==='ability'?160:220,audio.currentTime);
    o.frequency.exponentialRampToValueAtTime(type==='coin'?1500:80,audio.currentTime+.12);
    gain.gain.setValueAtTime(type==='shoot'?.008:.06,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.16);o.start();o.stop(audio.currentTime+.17);
  }catch{}
}
function checkpoint(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(game.snapshot()));}catch{}}
function start(resume=false){
  for(const map of [enemyModels,allyModels,coinModels,arrowModels]){for(const m of map.values())scene.remove(m);map.clear();}
  for(const p of particles)scene.remove(p.m);particles.length=0;
  game=new Game(resume?saved:null);started=true;paused=false;menuOpen=false;$('menu').hidden=true;$('game-ui').hidden=false;
  $('pause-menu').close();$('end-menu').close();buildTower(game.upgrades.tower);checkpoint();
  announce('La frontera te necesita.');canvas.focus();last=performance.now();
}
$('play').onclick=()=>start();$('continue').onclick=()=>start(true);$('retry').onclick=()=>start();
function pause(){
  if(!started||game.over)return;
  paused=true;release();$('pause-menu').showModal();
}
function resume(){paused=false;$('pause-menu').close();last=performance.now();}
$('pause').onclick=pause;$('resume').onclick=resume;
$('restart').onclick=()=>{ // Explicit second step inside the pause dialog protects a campaign.
  const button=$('restart');
  if(button.dataset.confirm==='yes'){button.dataset.confirm='';button.textContent='Nueva campaña';start();}
  else{button.dataset.confirm='yes';button.textContent='¿Empezar de cero? Pulsa otra vez';}
};
$('pause-menu').addEventListener('cancel',e=>{e.preventDefault();resume();});
$('end-menu').addEventListener('cancel',e=>e.preventDefault());
$('sound').onclick=()=>{sound=!sound;$('sound').textContent=`Sonido: ${sound?'activado':'desactivado'}`;beep('coin');};
$('ability').onclick=()=>{if(started&&!paused)game.ability();};
const keys=new Set();let pointer=null,origin={x:0,y:0},joystick={x:0,y:0};
function release(){keys.clear();pointer=null;joystick={x:0,y:0};$('joystick').style.display='none';}
addEventListener('keydown',e=>{
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();
  if(e.code==='Escape'){if($('pause-menu').open)resume();else pause();return;}
  if(e.repeat||!started||paused||game.over)return;
  if(e.code==='Space'){game.ability();return;}keys.add(e.code);
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>{release();if(started&&!paused&&!game.over)pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&started&&!paused&&!game.over)pause();});
canvas.addEventListener('pointerdown',e=>{
  if(!started||paused||game.over||pointer!==null)return;
  pointer=e.pointerId;canvas.setPointerCapture(pointer);origin={x:e.clientX,y:e.clientY};joystick={x:0,y:0};
  Object.assign($('joystick').style,{display:'block',left:`${e.clientX}px`,top:`${e.clientY}px`});$('stick').style.transform='none';
});
canvas.addEventListener('pointermove',e=>{
  if(pointer!==e.pointerId)return;let x=e.clientX-origin.x,y=e.clientY-origin.y;const d=Math.hypot(x,y),max=47;
  if(d>max){x=x/d*max;y=y/d*max;}joystick={x:x/max,y:y/max};$('stick').style.transform=`translate(${x}px,${y}px)`;
});
canvas.addEventListener('pointerup',e=>{if(e.pointerId===pointer)release();});canvas.addEventListener('pointercancel',release);
function input(){
  let x=joystick.x+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
  let z=joystick.y+(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0);
  // Align movement to the screen, including the isometric camera rotation.
  const a=.38;return{x:x*Math.cos(a)+z*Math.sin(a),z:-x*Math.sin(a)+z*Math.cos(a)};
}
function sync(map,items,create,update){
  const live=new Set(items.map(i=>i.id));for(const [id,m]of map)if(!live.has(id)){scene.remove(m);map.delete(id);}
  for(const i of items){let m=map.get(i.id);if(!m){m=create(i);map.set(i.id,m);scene.add(m);}update(m,i);}
}
const coinGeo=new T.CylinderGeometry(.27,.27,.09,10);
function syncWorld(dt){
  hero.position.set(game.player.x,0,game.player.z);hero.rotation.y=game.player.angle;
  hero.visible=game.player.invulnerable<=0||Math.floor(animTime*20)%2===0;
  const moving=started&&!paused&&Math.hypot(input().x,input().z)>.1;
  hero.userData.body.position.y=moving?Math.abs(Math.sin(animTime*12))*.09:Math.sin(animTime*2)*.025;
  hero.userData.legs.forEach((leg,i)=>leg.rotation.x=moving?Math.sin(animTime*12+i*Math.PI)*.45:0);
  ring.position.x=game.player.x;ring.position.z=game.player.z;
  ring.material.opacity=.35+Math.sin(animTime*2)*.12;
  sync(allyModels,game.allies,()=>character('ally'),(m,a)=>{
    const d=Math.hypot(m.position.x-a.x,m.position.z-a.z);m.position.set(a.x,0,a.z);
    const target=game.nearest(a,9);m.rotation.y=target?Math.atan2(target.x-a.x,target.z-a.z):game.player.angle;
    m.userData.body.position.y=(moving||d>.06)?Math.abs(Math.sin(animTime*12+a.id))*.08:0;
    m.userData.legs.forEach((l,i)=>l.rotation.x=(moving||d>.06)?Math.sin(animTime*12+a.id+i*Math.PI)*.35:0);
  });
  sync(enemyModels,game.enemies,e=>{
    const m=character('enemy');if(e.boss)m.scale.setScalar(2.4);
    const bar=new T.Group();bar.name='health';bar.position.y=e.boss?2.1:1.9;
    const bg=box(1,.11,.08,0x4c3a2f,0,0,0,bar),fill=box(.92,.065,.1,0xd9644e,0,0,.02,bar);bg.castShadow=false;fill.castShadow=false;
    m.add(bar);m.userData.health=fill;return m;
  },(m,e)=>{
    m.position.set(e.x,0,e.z);m.rotation.y=Math.atan2(-e.x,11-e.z);
    m.userData.body.position.y=Math.abs(Math.sin(animTime*8+e.id))*.09;
    m.userData.legs.forEach((l,i)=>l.rotation.x=Math.sin(animTime*8+e.id+i*Math.PI)*.3);
    m.userData.health.scale.x=Math.max(.001,e.hp/e.maxHp);m.userData.health.position.x=-(1-e.hp/e.maxHp)*.46;
    m.userData.body.scale.setScalar(e.flash>0?1.09:1);
  });
  sync(coinModels,game.coins,()=>{
    const g=new T.Group();const c=new T.Mesh(coinGeo,mat(0xe8bb4d));g.add(c);
    const crown=sphere(.13,0xffe29b,0,.07,0,g);crown.scale.y=.4;return g;
  },(m,c)=>{m.position.set(c.x,.22+Math.sin(animTime*3+c.id)*.07,c.z);m.rotation.z=Math.sin(animTime*2+c.id)*.15;m.rotation.y=animTime*.5+c.id;});
  sync(arrowModels,game.projectiles,p=>{
    const g=new T.Group();box(.045,.045,.65,p.source==='hero'?0xf6e2a0:0xc2e1e2,0,0,0,g);cylinder(0,.11,.25,4,0xebf9e3,0,0,.4,g).rotation.x=Math.PI/2;return g;
  },(m,p)=>{m.position.set(p.x,p.source==='tower'?3:1,p.z);const e=game.enemies.find(e=>e.id===p.target);if(e)m.rotation.y=Math.atan2(e.x-p.x,e.z-p.z);});
  for(const p of particles){p.life-=dt;p.vy-=11*dt;p.m.position.x+=p.vx*dt;p.m.position.y+=p.vy*dt;p.m.position.z+=p.vz*dt;p.m.rotation.x+=dt*6;p.m.scale.setScalar(Math.max(0,p.life));}
  for(let i=particles.length-1;i>=0;i--)if(particles[i].life<=0){scene.remove(particles[i].m);particles.splice(i,1);}
  BUILDINGS.forEach(drawPad);
}
function updateUI(){
  $('gold').textContent=game.gold;$('troops').textContent=game.allies.length;
  $('base-value').textContent=Math.ceil(game.hp)+'%';$('base-health').style.width=game.hp+'%';
  $('hero-value').textContent=Math.max(0,Math.ceil(game.player.hp));$('hero-health').style.width=Math.max(0,game.player.hp)+'%';
  $('wave').textContent=game.phase==='ready'?`PROX. OLEADA EN ${Math.max(0,Math.ceil(game.wait))}s`:`OLEADA ${game.wave} · ${game.enemies.length+game.spawnLeft} ENEMIGOS`;
  $('wave-count').textContent=`${String(game.wave||1).padStart(2,'0')} / 05`;
  const total=5+game.wave*3;
  $('wave-progress').style.width=(game.phase==='ready'?(16-game.wait)/16*100:(total-game.enemies.length-game.spawnLeft)/total*100)+'%';
  $('ability').disabled=game.cooldown>0;$('ability-text').textContent=game.cooldown>0?`${Math.ceil(game.cooldown)} s`:'LLAMADA REAL';
  const pad=BUILDINGS.find(b=>distance(b,game.player)<1.9&&game.available(b));
  $('context').hidden=!pad;
  if(pad){const paid=game.deposit.id===pad.id?game.deposit.paid:0;
    $('context-name').textContent=pad.name+' · '+pad.description;
    $('context-detail').textContent=game.gold>0?'Quédate en la zona para invertir oro':`Necesitas ${game.cost(pad)-paid} monedas más`;
    $('deposit-progress').style.width=paid/game.cost(pad)*100+'%';
  }
  $('objective-text').textContent=game.wave===0?'Recoge oro y acércate a una zona de mejora':game.upgrades.recruit<2?'Amplía tu tropa en la zona RECLUTAR':!game.upgrades.tower?'Construye la atalaya para proteger la entrada':game.upgrades.forge===0?'Mejora las armas de tu tropa en la FORJA':'Protege al comandante y la fortaleza';
  const ctx=$('map').getContext('2d');ctx.clearRect(0,0,120,150);ctx.fillStyle='#a5b88b55';ctx.fillRect(5,111,43,3);ctx.fillRect(72,111,43,3);
  function dot(x,z,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(60+x*2.7,80+z*2.5,r,0,Math.PI*2);ctx.fill();}
  BUILDINGS.forEach(b=>dot(b.x,b.z,3,'#c7b77b'));game.enemies.forEach(e=>dot(e.x,e.z,e.boss?4:2,'#ee8870'));game.coins.forEach(c=>dot(c.x,c.z,1,'#e6c46c'));dot(game.player.x,game.player.z,4,'#e3f0e2');
}
function end(){
  release();try{localStorage.removeItem(SAVE_KEY);}catch{}
  $('end-title').textContent=game.victory?'Larga vida al reino.':'El reino ha caído.';
  $('end-copy').textContent=game.victory?'Cinco oleadas. Una frontera intacta. Hoy el bosque duerme tranquilo.':'Todo gran rey necesita una segunda partida.';
  $('end-eyebrow').textContent=game.victory?'CROWNWOOD RESISTE':'EL BOSQUE RECUERDA';
  $('end-wave').textContent=game.victory?5:Math.max(0,game.wave-1);$('end-kills').textContent=game.kills;
  $('end-time').textContent=`${Math.floor(game.time/60)}:${String(Math.floor(game.time%60)).padStart(2,'0')}`;
  $('end-menu').showModal();
}
function events(){
  for(const e of game.events){
    if(e.type==='kill')burst(e.x,e.z,0xb75f46,e.boss?30:8);
    if(e.type==='coin')beep('coin');
    if(e.type==='build'){burst(e.x,e.z,0xf4d178,20);beep('build');announce(BUILDINGS.find(b=>b.id===e.id).name+': ¡mejora lista!');if(e.id==='tower')buildTower(game.upgrades.tower);checkpoint();}
    if(e.type==='ability'){burst(e.x,e.z,0xf5d58a,30);beep('ability');announce('¡Por Crownwood!');
      const effect=new T.Mesh(new T.RingGeometry(.8,1,60),new T.MeshBasicMaterial({color:0xffe3a1,transparent:true,opacity:.7,depthWrite:false}));effect.rotation.x=-Math.PI/2;effect.position.set(e.x,.1,e.z);scene.add(effect);particles.push({m:effect,vx:0,vz:0,vy:0,life:1,shock:true});
    }
    if(e.type==='wave'){announce(e.wave===5?'Última oleada · El señor carmesí':`Oleada ${e.wave} · A las armas`);}
    if(e.type==='clear'){announce('Frontera asegurada · +'+(8+e.wave*2)+' oro');checkpoint();}
    if(e.type==='hurt')beep('hurt');
    if(e.type==='victory'||e.type==='defeat')end();
  }game.events=[];
}
const focus=new T.Vector3(1,0,5);
function resize(){
  const w=innerWidth,h=innerHeight;renderer.setSize(w,h);
  const aspect=w/h,vertical=aspect<.75?29:aspect<1.2?33:35;
  camera.left=-vertical*aspect/2;camera.right=vertical*aspect/2;camera.top=vertical/2;camera.bottom=-vertical/2;camera.updateProjectionMatrix();
}addEventListener('resize',resize);resize();
function frame(now){
  requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000||.016);last=now;
  if(!paused){animTime+=dt;if(started&&!game.over){game.step(dt,input());events();}}
  syncWorld(paused?0:dt);
  for(const p of particles)if(p.shock){p.m.scale.setScalar((1-p.life)*10+.5);p.m.position.y=.1;p.vy=0;p.m.material.opacity=Math.max(0,p.life*.6);}
  if(started)updateUI();
  if(announceTimer>0){announceTimer-=dt;if(announceTimer<=0)$('announcement').classList.remove('show');}
  const target=menuOpen?new T.Vector3(1,0,5):new T.Vector3(game.player.x*.83,0,game.player.z-3.4);
  focus.lerp(target,1-Math.exp(-3*dt));camera.position.set(focus.x+11.5,26,focus.z+28.5);camera.lookAt(focus.x,0,focus.z);
  sun.position.set(focus.x-16,30,focus.z-12);sun.target.position.set(focus.x,0,focus.z);
  renderer.render(scene,camera);
}
requestAnimationFrame(frame);$('loading').remove();
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
