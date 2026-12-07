// Simulation independent from the renderer. Distances are in world units.
export const MAX_WAVES = 5;
export const SAVE_KEY = 'fake-ad-games.crownwood.v1';
export const BUILDINGS = [
  { id: 'recruit', name: 'Reclutar', description: '+2 arqueros', x: -6, z: 9, cost: 10, max: 5 },
  { id: 'tower', name: 'Atalaya', description: 'Defensa automática', x: 7, z: 4, cost: 16, max: 2 },
  { id: 'forge', name: 'Forja', description: '+35% de daño', x: -7, z: -1, cost: 20, max: 3 },
  { id: 'heal', name: 'Reparar', description: '+45 de fortaleza', x: 0, z: 14, cost: 12, max: 99 },
];
export const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
export class Game {
  constructor(saved = null, random = Math.random) {
    this.random = random;
    this.time=0; this.gold=8; this.hp=100; this.maxHp=100; this.kills=0;
    this.wave=0; this.phase='ready'; this.wait=14; this.spawnTime=0; this.spawnLeft=0;
    this.player={x:0,z:8,angle:Math.PI,hp:100,invulnerable:0};
    this.upgrades={recruit:0,tower:0,forge:0,heal:0};
    this.deposit={id:null,time:0,paid:0}; this.cooldown=0; this.heroFire=0; this.towerFire=0;
    this.nextId=1; this.enemies=[]; this.coins=[]; this.projectiles=[]; this.events=[];
    this.allies=[]; this.victory=false; this.over=false;
    if(saved && saved.version===1) this.restore(saved);
    this.syncAllies();
    for(let i=0;i<16;i++) this.dropCoin((this.random()-.5)*16, -2-this.random()*20,1);
  }
  emit(type, data={}) { this.events.push({type,...data}); }
  cost(b) { return b.cost + (b.id==='recruit'?this.upgrades.recruit*6:b.id==='tower'?this.upgrades.tower*16:b.id==='forge'?this.upgrades.forge*12:0); }
  available(b) { return this.upgrades[b.id]<b.max && (b.id!=='heal' || this.hp<100); }
  syncAllies() {
    const n=3+this.upgrades.recruit*2;
    while(this.allies.length<n) this.allies.push({id:this.nextId++, x:this.player.x, z:this.player.z+1, fire:this.random()*.7});
  }
  dropCoin(x,z,value=2) {this.coins.push({id:this.nextId++,x,z,value,age:0});}
  startWave() {
    if(this.wave>=MAX_WAVES || this.over) return;
    this.wave++; this.phase='battle'; this.spawnLeft=5+this.wave*3; this.spawnTime=0;
    this.emit('wave',{wave:this.wave});
  }
  spawnEnemy(boss=false) {
    const hp=boss?260:22+this.wave*7;
    const enemy={id:this.nextId++,x:(this.random()-.5)*14,z:-27-this.random()*5,hp,maxHp:hp,boss,
      speed:boss?1.05:1.15+this.wave*.13,attack:0,flash:0};
    this.enemies.push(enemy); return enemy;
  }
  nearest(from,range) {
    let best=null,d=range;
    for(const e of this.enemies) { const n=distance(from,e); if(e.hp>0 && n<d) {d=n;best=e;} }
    return best;
  }
  shoot(from,target,damage,source='ally') {
    this.projectiles.push({id:this.nextId++,x:from.x,z:from.z,target:target.id,damage,speed:22,source});
    this.emit('shoot',{x:from.x,z:from.z,source});
  }
  damage(e,n) {e.hp-=n;e.flash=.12;this.emit('hit',{x:e.x,z:e.z,amount:n,boss:e.boss});}
  ability() {
    if(this.cooldown>0||this.over) return false;
    this.cooldown=12;
    for(const e of this.enemies) if(distance(e,this.player)<9) {
      this.damage(e,40*(1+this.upgrades.forge*.35));
      const d=Math.max(.1,distance(e,this.player));
      e.x+=(e.x-this.player.x)/d*2;e.z+=(e.z-this.player.z)/d*2;
    }
    this.emit('ability',{x:this.player.x,z:this.player.z});return true;
  }
  step(dt,input={x:0,z:0}) {
    if(this.over)return;
    dt=clamp(dt,0,.05);this.time+=dt;this.cooldown=Math.max(0,this.cooldown-dt);
    const len=Math.hypot(input.x,input.z);
    if(len>.05) {
      const oldZ=this.player.z;
      this.player.x=clamp(this.player.x+input.x/Math.max(1,len)*5.5*dt,-16,16);
      this.player.z=clamp(this.player.z+input.z/Math.max(1,len)*5.5*dt,-25,17);
      if(Math.abs(this.player.x)>3.15&&Math.abs(this.player.x)<14.4&&Math.abs(this.player.z-6)<.5)
        this.player.z=oldZ>=6?6.51:5.49;
      this.player.angle=Math.atan2(input.x,input.z);
    }
    this.player.invulnerable=Math.max(0,this.player.invulnerable-dt);
    // Standing on a pad steadily deposits coins. Partial purchases survive leaving the pad.
    const pad=BUILDINGS.find(b=>distance(b,this.player)<1.9 && this.available(b));
    if(pad) {
      if(this.deposit.id!==pad.id) {
        // Refund an unfinished purchase before switching pads.
        this.gold+=this.deposit.paid;
        this.deposit={id:pad.id,time:0,paid:0};
      }
      this.deposit.time+=dt;
      if(this.deposit.time>.10 && this.gold>0) {
        this.deposit.time=0;this.gold--;this.deposit.paid++;
        this.emit('deposit',{x:pad.x,z:pad.z});
        if(this.deposit.paid>=this.cost(pad)) {
          this.upgrades[pad.id]++; if(pad.id==='heal') this.hp=Math.min(100,this.hp+45);
          this.syncAllies();this.deposit={id:pad.id,time:-.6,paid:0};
          this.emit('build',{id:pad.id,x:pad.x,z:pad.z});
        }
      }
    }
    // Formation follows the commander and shoots independently.
    this.allies.forEach((a,i)=>{
      const row=Math.floor(i/3),col=i%3;
      const tx=this.player.x+(col-1)*1.05,tz=this.player.z+1.4+row*.95;
      const k=1-Math.exp(-7*dt);a.x+=(tx-a.x)*k;a.z+=(tz-a.z)*k;
      a.fire-=dt;
      if(a.fire<=0) { const target=this.nearest(a,9);if(target){this.shoot(a,target,7*(1+this.upgrades.forge*.35));a.fire=.85+this.random()*.2;} }
    });
    this.heroFire-=dt;
    const target=this.nearest(this.player,8);
    if(target&&this.heroFire<=0) {this.shoot(this.player,target,15*(1+this.upgrades.forge*.35),'hero');this.heroFire=.65;}
    this.towerFire-=dt;
    if(this.upgrades.tower && this.towerFire<=0) {
      const tower={x:7,z:0};const enemy=this.nearest(tower,16);
      if(enemy){this.shoot(tower,enemy,18*this.upgrades.tower,'tower');this.towerFire=.6;}
    }
    for(const e of this.enemies) {
      if(e.hp<=0)continue;e.flash=Math.max(0,e.flash-dt);e.attack-=dt;
      const nearPlayer=distance(e,this.player)<1.25;
      if(nearPlayer) {
        if(e.attack<=0&&this.player.invulnerable===0){
          this.player.hp-=e.boss?20:8;this.player.invulnerable=.65;e.attack=1;
          this.emit('hurt');
        }
      } else if(e.z<10.5) {
        const tx=clamp(this.player.x,-4,4)*.25;
        const dx=tx-e.x,dz=11-e.z,d=Math.hypot(dx,dz);
        e.x+=dx/d*e.speed*dt;e.z+=dz/d*e.speed*dt;
      } else if(e.attack<=0) {this.hp-=e.boss?14:4;e.attack=1.4;this.emit('baseHit');}
    }
    for(const p of this.projectiles) {
      const e=this.enemies.find(e=>e.id===p.target&&e.hp>0);
      if(!e){p.dead=true;continue;}
      const dx=e.x-p.x,dz=e.z-p.z,d=Math.hypot(dx,dz);
      if(d<p.speed*dt+.3){this.damage(e,p.damage);p.dead=true;}
      else {p.x+=dx/d*p.speed*dt;p.z+=dz/d*p.speed*dt;}
    }
    this.projectiles=this.projectiles.filter(p=>!p.dead);
    for(const e of this.enemies) if(e.hp<=0) {
      this.kills++;this.emit('kill',{x:e.x,z:e.z,boss:e.boss});
      for(let j=0;j<(e.boss?14:3);j++)this.dropCoin(e.x+(this.random()-.5)*1.8,e.z+(this.random()-.5)*1.8,e.boss?3:2);
    }
    this.enemies=this.enemies.filter(e=>e.hp>0);
    for(const c of this.coins) {
      c.age+=dt;const d=distance(c,this.player);
      if(d<3.6){const k=Math.min(1,dt*10);c.x+=(this.player.x-c.x)*k;c.z+=(this.player.z-c.z)*k;}
      if(d<.6){this.gold+=c.value;c.dead=true;this.emit('coin',{x:c.x,z:c.z,value:c.value});}
    }
    this.coins=this.coins.filter(c=>!c.dead);
    if(this.phase==='ready') {this.wait-=dt;if(this.wait<=0)this.startWave();}
    else {
      this.spawnTime-=dt;
      if(this.spawnLeft>0&&this.spawnTime<=0){
        this.spawnEnemy(this.wave===MAX_WAVES&&this.spawnLeft===1);this.spawnLeft--;this.spawnTime=1.0;
      }
      if(this.spawnLeft===0&&this.enemies.length===0) {
        if(this.wave===MAX_WAVES){this.over=true;this.victory=true;this.emit('victory');}
        else {this.phase='ready';this.wait=16;this.gold+=8+this.wave*2;this.player.hp=Math.min(100,this.player.hp+25);this.emit('clear',{wave:this.wave});}
      }
    }
    if(this.hp<=0||this.player.hp<=0){this.over=true;this.victory=false;this.hp=Math.max(0,this.hp);this.emit('defeat');}
  }
  snapshot() {
    // Checkpoint between waves; active waves restart on reload, with the original budget.
    return {version:1,wave:Math.max(0,this.wave-(this.phase==='battle'?1:0)),gold:this.gold+this.deposit.paid,
      hp:this.hp,playerHp:this.player.hp,upgrades:{...this.upgrades},kills:this.kills};
  }
  restore(s) {
    const number=(v,min,max,fallback)=>Number.isFinite(v)?clamp(v,min,max):fallback;
    this.wave=number(s.wave,0,MAX_WAVES-1,0);this.gold=Math.floor(number(s.gold,0,10000,8));
    this.hp=number(s.hp,1,100,100);this.player.hp=number(s.playerHp,1,100,100);
    for(const b of BUILDINGS)this.upgrades[b.id]=Math.floor(number(s.upgrades?.[b.id],0,b.max,0));
    this.kills=number(s.kills,0,10000,0);this.wait=12;
  }
}
