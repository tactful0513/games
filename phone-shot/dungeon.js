// 던전모드: 몬스터 종류·층, 폰 방향 계산, 화면 투영, 명중 판정, 방장 시뮬레이션
export const KINDS = {
  slime:    { name: '젤리 슬라임', hp: 2, speed: 0.10, dmg: 40,  pts: 20,  size: 0.9, fly: false },
  bat:      { name: '불꽃 박쥐',   hp: 1, speed: 0.17, dmg: 30,  pts: 20,  size: 0.8, fly: true },
  skeleton: { name: '해골 기사',   hp: 4, speed: 0.08, dmg: 60,  pts: 40,  size: 1.15, fly: false },
  golem:    { name: '바위 골렘',   hp: 7, speed: 0.05, dmg: 100, pts: 60,  size: 1.35, fly: false },
  boss:     { name: '용암 마왕',   hp: 0, speed: 0,    dmg: 120, pts: 300, size: 2.4, fly: false },
};
export const STAGES = [
  { name: '1층', kinds: ['slime', 'slime', 'bat'] },
  { name: '2층', kinds: ['skeleton', 'bat', 'golem', 'slime'] },
  { name: '보스층', boss: true, kinds: ['bat', 'slime'] },
];
export const D_HP = 1000;
export const HFOV = 50; // ponytail: 화면 가로 시야각 추정치 — 폰에서 몬스터가 너무 빨리/느리게 지나가면 이 값 조정
const BOSS_EVERY = 7;   // 보스 공격 간격(초)

const R = Math.PI / 180;
export const wrap = d => ((d % 360) + 540) % 360 - 180;

// 폰 기울기(alpha·beta·gamma) → 뒷면 카메라가 보는 방향 (yaw: 0~360, pitch: 위 +)
export function viewDir(a, b, g) {
  const cA = Math.cos(a * R), sA = Math.sin(a * R), cB = Math.cos(b * R), sB = Math.sin(b * R), cG = Math.cos(g * R), sG = Math.sin(g * R);
  const x = -(cA * sG + cG * sA * sB), y = -(sA * sG - cA * cG * sB), z = -cB * cG;
  return { yaw: (Math.atan2(x, y) / R + 360) % 360, pitch: Math.asin(Math.max(-1, Math.min(1, z))) / R };
}

// 몬스터 → 화면 위치·크기 (가까울수록 커짐)
export function project(m, view, w, h) {
  const vfov = HFOV * h / w;
  const near = m.k === 'boss' ? 0.75 : 1 - m.dist;
  return {
    x: w / 2 + wrap(m.yaw - view.yaw) / HFOV * w,
    y: h / 2 - (m.pitch - view.pitch) / vfov * h,
    size: Math.min(w, h) * 0.3 * KINDS[m.k].size * (0.35 + near * 0.9),
    dx: wrap(m.yaw - view.yaw),
  };
}

// 화면 가운데 조준점에 걸린 몬스터 (겹치면 가까운 쪽). 위쪽 30%를 맞히면 치명타
export function hitTest(mons, view, w, h) {
  let best = null;
  for (const m of mons) {
    const p = project(m, view, w, h), dx = w / 2 - p.x, dy = h / 2 - p.y;
    if (Math.abs(dx) < p.size * 0.4 && Math.abs(dy) < p.size * 0.45 && (!best || m.dist < best.m.dist)) best = { m, crit: dy < -p.size * 0.15 };
  }
  return best && { id: best.m.id, k: best.m.k, crit: best.crit };
}

/* ----- 방장 시뮬레이션 ----- */
export const newDungeon = n => ({ stage: 0, kills: 0, goal: 10 + 3 * n, mons: [], nextId: 1, spawnT: 1.5, bossT: 0, hp: D_HP, n, result: null });

function spawn(D, k, rnd, extra = {}) {
  const base = KINDS[k].fly ? 12 + rnd() * 12 : -4 + rnd() * 6;
  const hp = k === 'boss' ? 25 + 12 * D.n : KINDS[k].hp;
  D.mons.push({ id: D.nextId++, k, yaw: rnd() * 360, pitch: base, base, dist: 1, drift: (rnd() - 0.5) * 20, hp, max: hp, t: 0, ...extra });
}

function nextStage(D, rnd) {
  D.stage++; D.kills = 0; D.mons = []; D.spawnT = 2.5; D.bossT = 0;
  if (STAGES[D.stage].boss) spawn(D, 'boss', rnd, { dist: 0.25, pitch: 3, base: 3, drift: 0 });
}

// dt초 진행. 몬스터 이동·공격·소환. 우리 팀이 받은 피해를 돌려준다
export function stepWorld(D, dt, rnd = Math.random) {
  const st = STAGES[D.stage], before = D.hp;
  for (const m of D.mons) {
    if (m.k === 'boss') continue;
    m.dist -= KINDS[m.k].speed * dt;
    m.yaw = (m.yaw + m.drift * dt + 360) % 360;
    m.t += dt;
    if (KINDS[m.k].fly) m.pitch = m.base + Math.sin(m.t * 2.5) * 4;
  }
  for (const m of D.mons) if (m.dist <= 0) D.hp -= KINDS[m.k].dmg; // 코앞까지 온 몬스터는 공격하고 사라짐
  D.mons = D.mons.filter(m => m.dist > 0);

  const boss = D.mons.find(m => m.k === 'boss');
  if (boss && (D.bossT += dt) >= BOSS_EVERY) { // 보스는 주기적으로 공격하고 자리를 옮김
    D.bossT = 0; D.hp -= KINDS.boss.dmg; boss.yaw = (boss.yaw + 40 + rnd() * 80) % 360;
  }

  const minions = D.mons.filter(m => m.k !== 'boss').length;
  const cap = st.boss ? 2 + (D.n >> 1) : 2 + D.n;
  if ((D.spawnT -= dt) <= 0 && minions < cap && (st.boss || D.kills + minions < D.goal)) {
    D.spawnT = st.boss ? 4 : 1.6;
    spawn(D, st.kinds[rnd() * st.kinds.length | 0], rnd);
  }
  D.hp = Math.max(0, D.hp);
  if (!D.hp) D.result = 'wipe';
  return before - D.hp;
}

// 명중 처리. { killed, k } 또는 이미 없는 몬스터면 null
export function damage(D, id, crit, rnd = Math.random) {
  const m = D.mons.find(x => x.id === id);
  if (!m || D.result) return null;
  m.hp -= crit ? 2 : 1;
  if (m.hp > 0) return { killed: false, k: m.k };
  D.mons = D.mons.filter(x => x !== m);
  if (m.k === 'boss') D.result = 'clear';
  else if (!STAGES[D.stage].boss && ++D.kills >= D.goal) nextStage(D, rnd);
  return { killed: true, k: m.k };
}
