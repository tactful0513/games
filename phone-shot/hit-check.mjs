// 부위 판정 검사: node hit-check.mjs
import assert from 'node:assert';
import { classifyHit } from './hit.js';

const pose = [];
const set = (i, x, y) => (pose[i] = { x, y, visibility: 1 });
for (let i = 0; i <= 10; i++) set(i, 0.48 + (i % 3) * 0.02, 0.28 + (i % 2) * 0.02); // 얼굴
set(11, 0.4, 0.4); set(12, 0.6, 0.4);        // 어깨
set(13, 0.35, 0.52); set(15, 0.33, 0.62);    // 왼팔
set(14, 0.65, 0.52); set(16, 0.67, 0.62);    // 오른팔
set(23, 0.42, 0.65); set(24, 0.58, 0.65);    // 골반
set(25, 0.43, 0.8); set(27, 0.43, 0.95);     // 왼다리
set(26, 0.57, 0.8); set(28, 0.57, 0.95);     // 오른다리

assert.equal(classifyHit([pose], { x: 0.5, y: 0.29 }), 'head');
assert.equal(classifyHit([pose], { x: 0.5, y: 0.5 }), 'body');
assert.equal(classifyHit([pose], { x: 0.34, y: 0.57 }), 'limb');
assert.equal(classifyHit([pose], { x: 0.43, y: 0.88 }), 'limb');
assert.equal(classifyHit([pose], { x: 0.9, y: 0.5 }), null);
assert.equal(classifyHit([], { x: 0.5, y: 0.5 }), null);

const upper = pose.map((p, i) => (i >= 23 ? { ...p, visibility: 0.1 } : p)); // 상반신만 보임
assert.equal(classifyHit([upper], { x: 0.5, y: 0.55 }), 'body');

const far = pose.map(p => ({ ...p, x: p.x + 0.3 }));
assert.equal(classifyHit([far, pose], { x: 0.5, y: 0.29 }), 'head'); // 두 명 중 맞은 사람
console.log('hit-check OK');
