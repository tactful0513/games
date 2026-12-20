// 부위 판정: 조준점과 MediaPipe 자세 랜드마크(33개)로 'head' | 'body' | 'limb' | null
export const POINTS = { head: 100, body: 50, limb: 20 };

const LIMBS = [[11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const avg = ps => ({ x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length });

function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
  return dist(p, { x: a.x + t * dx, y: a.y + t * dy });
}

function inPoly(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function classifyPose(lm, aim, aspect) {
  // x에 화면비를 곱해 실제 비율로 거리를 잰다
  const P = i => (lm[i] && (lm[i].visibility ?? 1) > 0.5 ? { x: lm[i].x * aspect, y: lm[i].y } : null);
  const a = { x: aim.x * aspect, y: aim.y };
  const ls = P(11), rs = P(12);
  const sw = ls && rs ? dist(ls, rs) : null; // 어깨너비 = 몸 크기 기준

  const face = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(P).filter(Boolean);
  if (face.length) {
    const c = avg(face);
    const r = sw ? sw * 0.35 : Math.max(...face.map(p => dist(p, c))) * 1.6;
    if (dist(a, c) < r) return 'head';
  }
  if (!sw) return null;

  let lh = P(23), rh = P(24);
  if (!lh || !rh) { // 골반이 안 보이면 어깨 아래로 몸통을 짐작
    const d = sw * 1.3;
    lh = { x: ls.x, y: ls.y + d }; rh = { x: rs.x, y: rs.y + d };
  }
  const torso = [ls, rs, rh, lh];
  if (inPoly(a, torso) || torso.some((p, i) => segDist(a, p, torso[(i + 1) % 4]) < sw * 0.1)) return 'body';

  for (const [i, j] of LIMBS) {
    const p = P(i), q = P(j);
    if (p && q && segDist(a, p, q) < sw * 0.15) return 'limb';
  }
  return null;
}

// ponytail: 여러 명이 겹치면 점수가 가장 높은 부위로 판정 — 겹침이 잦으면 가장 앞사람(어깨너비 큰 쪽) 우선으로
export function classifyHit(poses, aim = { x: 0.5, y: 0.5 }, aspect = 1) {
  let best = null;
  for (const lm of poses || []) {
    const part = classifyPose(lm, aim, aspect);
    if (part && (!best || POINTS[part] > POINTS[best])) best = part;
  }
  return best;
}
