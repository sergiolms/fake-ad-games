import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,BUILDINGS,MAX_WAVES} from '../games/crownwood/core.mjs';
const random=()=>.5;
function advance(game,seconds,input={x:0,z:0}){for(let i=0;i<Math.ceil(seconds/.05);i++)game.step(.05,input);}

test('a new campaign gives a commander, three archers and affordable starting goals',()=>{
  const game=new Game(null,random);assert.equal(game.allies.length,3);assert.equal(game.gold,8);
  assert.equal(game.wave,0);assert.equal(game.coins.length,16);assert.ok(game.wait>10);
});
test('coins are magnetically collected once and add their real value',()=>{
  const game=new Game(null,random);game.coins=[];game.dropCoin(1,8,3);
  advance(game,1);assert.equal(game.gold,11);assert.equal(game.coins.length,0);
  advance(game,1);assert.equal(game.gold,11);
});
test('standing on a purchase pad spends gold and permanently adds archers',()=>{
  const game=new Game(null,random);game.coins=[];game.gold=10;game.player.x=-6;game.player.z=9;
  advance(game,2);assert.equal(game.gold,0);assert.equal(game.upgrades.recruit,1);assert.equal(game.allies.length,5);
});
test('an unfinished purchase is refunded when switching pads',()=>{
  const game=new Game(null,random);game.coins=[];game.gold=10;game.player.x=-6;game.player.z=9;
  advance(game,.5);assert.ok(game.deposit.paid>0);const spent=game.deposit.paid;
  assert.equal(game.gold,10-spent);game.player.x=7;game.player.z=4;advance(game,.05);
  assert.equal(game.deposit.id,'tower');assert.equal(game.gold,10);assert.equal(game.deposit.paid,0);
});
test('a cash-strapped player can finish a partial purchase after earning more gold',()=>{
  const game=new Game(null,random);game.coins=[];game.gold=3;game.player.x=-6;game.player.z=9;
  advance(game,1);assert.equal(game.deposit.paid,3);assert.equal(game.upgrades.recruit,0);
  game.gold=7;advance(game,2);assert.equal(game.upgrades.recruit,1);assert.equal(game.gold,0);
});
test('automatic arrows kill enemies and create collectible loot',()=>{
  const game=new Game(null,random);game.coins=[];game.phase='battle';game.wave=1;game.spawnLeft=0;
  const e=game.spawnEnemy();e.x=0;e.z=2;
  advance(game,4);assert.equal(game.enemies.length,0);assert.equal(game.kills,1);
  assert.equal(game.coins.length,3);assert.equal(game.phase,'ready');
});
test('royal call respects range and cooldown',()=>{
  const game=new Game(null,random);game.wave=1;const near=game.spawnEnemy(),far=game.spawnEnemy();
  near.x=0;near.z=4;far.x=0;far.z=-20;const farHp=far.hp;
  assert.equal(game.ability(),true);assert.ok(near.hp<0);assert.equal(far.hp,farHp);
  assert.equal(game.ability(),false);assert.equal(game.cooldown,12);
});
test('a fortification repairs damage without exceeding full health',()=>{
  const game=new Game(null,random);game.coins=[];game.hp=80;game.gold=12;game.player.z=14;
  advance(game,2);assert.equal(game.hp,100);assert.equal(game.gold,0);
  assert.equal(game.available(BUILDINGS.find(b=>b.id==='heal')),false);
});
test('an undefended fortress eventually falls',()=>{
  const game=new Game(null,random);game.allies=[];game.player.x=-16;game.player.z=-25;
  game.wave=2;game.phase='battle';const e=game.spawnEnemy();e.z=11;e.x=0;
  advance(game,40);assert.equal(game.over,true);assert.equal(game.victory,false);assert.equal(game.hp,0);
});
test('the fifth wave only wins after every enemy has been defeated',()=>{
  const game=new Game(null,random);game.wave=MAX_WAVES;game.phase='battle';game.spawnLeft=0;
  const boss=game.spawnEnemy(true);advance(game,.05);assert.equal(game.over,false);
  boss.hp=0;advance(game,.05);assert.equal(game.over,true);assert.equal(game.victory,true);
});
test('snapshot refunds pending gold and restores a playable checkpoint',()=>{
  const game=new Game(null,random);game.wave=3;game.phase='battle';game.gold=24;game.deposit.paid=5;game.upgrades.recruit=2;
  const saved=game.snapshot(),restored=new Game(saved,random);
  assert.equal(restored.wave,2);assert.equal(restored.gold,29);assert.equal(restored.allies.length,7);
  assert.equal(restored.enemies.length,0);assert.equal(restored.phase,'ready');
});
test('malformed stored values are bounded instead of breaking a campaign',()=>{
  const game=new Game({version:1,wave:999,gold:-2,hp:null,upgrades:{recruit:100,forge:'oops'}},random);
  assert.equal(game.wave,4);assert.equal(game.gold,0);assert.equal(game.hp,100);assert.equal(game.allies.length,13);
  assert.equal(game.upgrades.forge,0);
});
test('movement is normalized, bounds enforced and the palisade leaves its central gate open',()=>{
  const game=new Game(null,random);game.wait=1000;game.coins=[];const x=game.player.x,z=game.player.z;
  advance(game,1,{x:1,z:1});assert.ok(Math.hypot(game.player.x-x,game.player.z-z)<=5.51);
  game.player.x=8;game.player.z=8;advance(game,1,{x:0,z:-1});assert.ok(game.player.z>6);
  game.player.x=0;game.player.z=8;advance(game,1,{x:0,z:-1});assert.ok(game.player.z<6);
  advance(game,10,{x:1,z:0});assert.equal(game.player.x,16);
});
