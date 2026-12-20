// 던전 로직 검사: node dungeon-check.mjs
import assert from 'node:assert';
import { viewDir, project, hitTest, blastIds, newDungeon, stepWorld, damage, pickup, nextStage, KINDS, STAGES, DIFF, D_HP } from './dungeon.js';

const near = (a, b, e = 0.5) => assert.ok(Math.abs(a - b) < e, `${a} ≈ ${b}`);
// 폰을 세워 북쪽을 보면 yaw 0, 수평. 왼쪽으로 90도 돌면 서쪽(270). 눕히면 아래(-90)
let v = viewDir(0, 90, 0); near(v.yaw, 0); near(v.pitch, 0);
v = viewDir(90, 90, 0); near(v.yaw, 270); near(v.pitch, 0);
near(viewDir(0, 0, 0).pitch, -90);
near(viewDir(0, 120, 0).pitch, 30);

// 투영·조준
const W = 400, H = 800, view = { yaw: 10, pitch: 0 };
const m = { id: 1, k: 'crawler', yaw: 10, pitch: 0, dist: 0.5 };
const p = project(m, view, W, H); near(p.x, 200); near(p.y, 400);
near(project({ ...m, yaw: 22.5 }, view, W, H).x, 300);
near(project({ ...m, yaw: 355 }, { yaw: 5, pitch: 0 }, W, H).x, 200 - 10 / 50 * 400);
assert.deepEqual(hitTest([m], view, W, H), { id: 1, k: 'crawler', crit: false });
assert.equal(hitTest([{ ...m, pitch: -3 }], view, W, H)?.crit, true);
assert.equal(hitTest([{ ...m, yaw: 60 }], view, W, H), null);
assert.equal(hitTest([m, { ...m, id: 2, dist: 0.2 }], view, W, H).id, 2);
assert.equal(hitTest([{ ...m, hide: true }], view, W, H), null, '숨은 스토커는 못 맞힘');
assert.deepEqual(blastIds([m, { ...m, id: 3, yaw: 40 }], view), [1]);

// 난이도: 상일수록 처치 목표·보스 체력이 큼
assert.ok(newDungeon(2, 'hard').goal > newDungeon(2, 'normal').goal && newDungeon(2, 'normal').goal > newDungeon(2, 'easy').goal);
assert.equal(newDungeon(2, 'easy').goal, 14);

// 5개 작전을 끝까지: 웨이브 → 보스 → (스토리 대기) → 다음 작전 … → 클리어
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const D = newDungeon(2, 'normal');
for (let t = 0; t < 3; t += 0.2) stepWorld(D, 0.2, rnd);
assert.ok(D.mons.length > 0, '몬스터가 나와야 함');
const hitAll = () => { for (const x of [...D.mons]) damage(D, x.id, 3, rnd); };
const bossHp = {};
for (let s = 0; s < STAGES.length; s++) {
  assert.equal(D.stage, s);
  let guard = 0;
  while (D.part === 'wave') { hitAll(); stepWorld(D, 2, rnd); D.hp = D_HP; assert.ok(guard++ < 500); }
  const boss = D.mons.find(x => x.k === STAGES[s].boss); assert.ok(boss, '보스 등장');
  bossHp[boss.k] = boss.max;
  if (boss.k === 'colossus') { assert.ok(boss.armor > 0); damage(D, boss.id, 1, rnd); assert.equal(boss.hp, boss.max, '장갑이 먼저 깎임'); }
  while (!D.wait && !D.result) { damage(D, boss.id, 2, rnd); stepWorld(D, 0.2, rnd); D.hp = D_HP; }
  if (boss.k === 'gate') assert.ok(boss.p2, '최종 보스 2페이즈');
  if (s < STAGES.length - 1) { assert.equal(D.wait, true); assert.equal(stepWorld(D, 5, rnd), 0, '스토리 중엔 멈춤'); nextStage(D); }
}
assert.equal(D.result, 'clear');
assert.equal(bossHp.hive, Math.round((18 + 16) * DIFF.normal.boss));

// 이그니스는 화염구를 쏘고, 화염구는 쏴서 없앨 수 있음
const F = newDungeon(1, 'easy'); F.stage = 3; F.part = 'boss';
F.mons.push({ id: 50, k: 'ignis', yaw: 0, pitch: 4, base: 4, dist: 0.25, drift: 0, hp: 30, max: 30, t: 0, cd: 0.1 });
stepWorld(F, 0.2, rnd);
const fb = F.mons.find(x => x.k === 'fireball'); assert.ok(fb, '화염구 발사');
assert.equal(damage(F, fb.id, 1, rnd).killed, true);

// 아이템: 떨어지고, 주우면 팀 아이템은 바로 적용, 시간이 지나면 사라짐
const G = newDungeon(1, 'easy'); G.df = { ...G.df, drop: 1 };
G.mons.push({ id: 60, k: 'crawler', yaw: 0, pitch: 0, base: 0, dist: 0.5, drift: 0, hp: 1, max: 1, t: 0 });
damage(G, 60, 1, rnd); assert.equal(G.items.length, 1);
G.hp = 500; G.items[0].t = 'med'; assert.equal(pickup(G, G.items[0].id), 'med'); assert.equal(G.hp, 650);
assert.equal(pickup(G, 999), null);
G.items.push({ id: 70, k: 'item', t: 'shield', yaw: 0, pitch: 0, dist: 0.45, life: 1 }); stepWorld(G, 1.5, rnd); assert.equal(G.items.length, 0);

// 방어막은 피해 절반, 코앞까지 온 몬스터는 공격, 체력 0이면 전멸
const E = newDungeon(1, 'easy'); E.shield = 5;
E.mons.push({ id: 99, k: 'brute', yaw: 0, pitch: 0, base: 0, dist: 0.01, drift: 0, hp: 6, max: 6, t: 0 });
assert.equal(stepWorld(E, 0.5, rnd), KINDS.brute.dmg / 2);
E.hp = 10; E.shield = 0; E.mons.push({ id: 100, k: 'crawler', yaw: 0, pitch: 0, base: 0, dist: 0.01, drift: 0, hp: 1, max: 1, t: 0 });
stepWorld(E, 0.5, rnd); assert.equal(E.result, 'wipe');
console.log('dungeon-check OK');
