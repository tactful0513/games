// 던전 로직 검사: node dungeon-check.mjs
import assert from 'node:assert';
import { viewDir, project, hitTest, newDungeon, stepWorld, damage, KINDS, STAGES, D_HP } from './dungeon.js';

const near = (a, b, e = 0.5) => assert.ok(Math.abs(a - b) < e, `${a} ≈ ${b}`);
// 폰을 세워 북쪽을 보면 yaw 0, 수평. 왼쪽으로 90도 돌면 서쪽(270). 눕히면 아래(-90)
let v = viewDir(0, 90, 0); near(v.yaw, 0); near(v.pitch, 0);
v = viewDir(90, 90, 0); near(v.yaw, 270); near(v.pitch, 0);
near(viewDir(0, 0, 0).pitch, -90);
near(viewDir(0, 120, 0).pitch, 30);

// 정면 몬스터는 화면 가운데, 오른쪽 12.5도 몬스터는 화면 3/4 지점
const W = 400, H = 800, view = { yaw: 10, pitch: 0 };
const m = { id: 1, k: 'slime', yaw: 10, pitch: 0, dist: 0.5 };
const p = project(m, view, W, H); near(p.x, 200); near(p.y, 400);
near(project({ ...m, yaw: 22.5 }, view, W, H).x, 300);
near(project({ ...m, yaw: 355 }, { yaw: 5, pitch: 0 }, W, H).x, 200 - 10 / 50 * 400); // 0도 경계 넘어가도 정상

// 조준: 가운데면 명중, 위쪽이면 치명타, 빗나가면 null, 겹치면 가까운 몬스터
assert.deepEqual(hitTest([m], view, W, H), { id: 1, k: 'slime', crit: false });
assert.equal(hitTest([{ ...m, pitch: -3 }], view, W, H)?.crit, true);
assert.equal(hitTest([{ ...m, yaw: 60 }], view, W, H), null);
assert.equal(hitTest([m, { ...m, id: 2, dist: 0.2 }], view, W, H).id, 2);

// 시뮬레이션: 1층 목표 처치 → 2층, 2층 → 보스 등장, 보스 처치 → 클리어
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const D = newDungeon(2);
assert.equal(D.goal, 16);
for (let t = 0; t < 3; t += 0.2) stepWorld(D, 0.2, rnd);
assert.ok(D.mons.length > 0, '몬스터가 나와야 함');
const killAll = () => { for (const x of [...D.mons]) while (damage(D, x.id, true, rnd)?.killed === false); };
while (D.stage === 0) { killAll(); stepWorld(D, 2, rnd); }
assert.equal(D.stage, 1);
while (D.stage === 1) { killAll(); stepWorld(D, 2, rnd); }
assert.equal(STAGES[D.stage].boss, true);
const boss = D.mons.find(x => x.k === 'boss'); assert.equal(boss.hp, 25 + 12 * 2);
assert.equal(damage(D, boss.id, false, rnd).killed, false);
while (!D.result) damage(D, boss.id, true, rnd);
assert.equal(D.result, 'clear');

// 몬스터가 코앞까지 오면 팀 체력이 깎이고, 0이 되면 전멸
const E = newDungeon(1); E.mons.push({ id: 99, k: 'golem', yaw: 0, pitch: 0, base: 0, dist: 0.01, drift: 0, hp: 7, max: 7, t: 0 });
assert.equal(stepWorld(E, 0.5, rnd), KINDS.golem.dmg); assert.equal(E.hp, D_HP - 100);
E.hp = 10; E.mons.push({ id: 100, k: 'slime', yaw: 0, pitch: 0, base: 0, dist: 0.01, drift: 0, hp: 2, max: 2, t: 0 });
stepWorld(E, 0.5, rnd); assert.equal(E.result, 'wipe');
console.log('dungeon-check OK');
