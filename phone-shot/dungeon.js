// 던전모드 「블랙게이트」: 몬스터·작전·난이도·아이템, 폰 방향 계산, 화면 투영, 명중 판정, 방장 시뮬레이션
export const KINDS = {
  crawler:  { name: '크롤러',     hp: 1, speed: 0.16, dmg: 30,  pts: 15, size: 0.85 },
  stalker:  { name: '스토커',     hp: 2, speed: 0.11, dmg: 50,  pts: 25, size: 1.05 },
  widow:    { name: '위도우',     hp: 3, speed: 0.09, dmg: 50,  pts: 30, size: 1.0 },
  wraith:   { name: '레이스',     hp: 1, speed: 0.20, dmg: 30,  pts: 20, size: 0.95, fly: true },
  spitter:  { name: '스피터',     hp: 2, speed: 0.08, dmg: 40,  pts: 30, size: 0.95 },
  brute:    { name: '브루트',     hp: 6, speed: 0.05, dmg: 110, pts: 50, size: 1.4 },
  acid:     { name: '산성 덩어리', hp: 1, speed: 0.22, dmg: 40,  pts: 5,  size: 0.35, proj: true },
  fireball: { name: '화염구',     hp: 1, speed: 0.25, dmg: 60,  pts: 5,  size: 0.45, proj: true },
  decoy:    { name: '팬텀',       hp: 1, speed: 0,    dmg: 0,   pts: 0,  size: 2.1, img: 'phantom' },
  item:     { name: '아이템',     hp: 1, speed: 0,    dmg: 0,   pts: 0,  size: 0.45 },
  // 보스: hp는 작전·인원수로 계산 (BOSS_HP)
  hive:     { name: '하이브 마더', dmg: 80,  pts: 300, size: 2.3, boss: true, every: 8 },
  phantom:  { name: '팬텀',       dmg: 90,  pts: 350, size: 2.1, boss: true, every: 7 },
  colossus: { name: '콜로서스',   dmg: 130, pts: 400, size: 2.5, boss: true, every: 9 },
  ignis:    { name: '이그니스',   dmg: 100, pts: 450, size: 2.4, boss: true, every: 8 },
  gate:     { name: '게이트키퍼', dmg: 140, pts: 700, size: 2.5, boss: true, every: 8 },
};
const BOSS_HP = { hive: [18, 8], phantom: [20, 9], colossus: [18, 8], ignis: [24, 10], gate: [34, 14] }; // [기본, 1인당]

export const STAGES = [
  { name: '작전 1 · 지하철역',     kinds: ['crawler', 'crawler', 'wraith'], boss: 'hive' },
  { name: '작전 2 · 폐쇄 병동',    kinds: ['crawler', 'stalker', 'stalker', 'wraith'], boss: 'phantom' },
  { name: '작전 3 · 컨테이너 항만', kinds: ['crawler', 'widow', 'spitter', 'brute'], boss: 'colossus' },
  { name: '작전 4 · 발전소',       kinds: ['wraith', 'spitter', 'widow', 'brute', 'stalker'], boss: 'ignis' },
  { name: '작전 5 · 균열 핵심부',   kinds: ['crawler', 'stalker', 'widow', 'wraith', 'spitter', 'brute'], boss: 'gate' },
];

// 하 = 처음 만든 난이도. spd·dmg·goal·boss는 배율, cap은 동시에 나오는 수 추가, rate는 보스 공격 간격 배율
export const DIFF = {
  easy:   { name: '하', spd: 1,   dmg: 1,   goal: 1,   cap: 0, boss: 1,   rate: 1,    drop: 0.20, heal: 300 },
  normal: { name: '중', spd: 1.3, dmg: 1.3, goal: 1.3, cap: 1, boss: 1.4, rate: 0.8,  drop: 0.15, heal: 150 },
  hard:   { name: '상', spd: 1.6, dmg: 1.6, goal: 1.6, cap: 2, boss: 1.9, rate: 0.65, drop: 0.10, heal: 0 },
};

// 아이템: team = 팀 전체에 바로 적용, 아니면 쏜 사람만. w = 나올 확률 가중치
export const ITEMS = {
  med:    { name: '메디킷',    icon: '🩹', w: 30, team: true },
  shield: { name: '방어막',    icon: '🛡️', w: 10, team: true },
  power:  { name: '강화탄',    icon: '💥', w: 20 },
  mag:    { name: '확장 탄창', icon: '🔫', w: 15 },
  nade:   { name: '수류탄',    icon: '💣', w: 17 },
  k2:     { name: 'K2 소총',   icon: '🪖', w: 8 },
};

export const D_HP = 1000;
export const HFOV = 50; // ponytail: 화면 가로 시야각 추정치 — 폰에서 몬스터가 너무 빨리/느리게 지나가면 이 값 조정

const R = Math.PI / 180;
export const wrap = d => ((d % 360) + 540) % 360 - 180;

// 폰 기울기(alpha·beta·gamma) → 뒷면 카메라가 보는 방향 (yaw: 0~360, pitch: 위 +)
export function viewDir(a, b, g) {
  const cA = Math.cos(a * R), sA = Math.sin(a * R), cB = Math.cos(b * R), sB = Math.sin(b * R), cG = Math.cos(g * R), sG = Math.sin(g * R);
  const x = -(cA * sG + cG * sA * sB), y = -(sA * sG - cA * cG * sB), z = -cB * cG;
  return { yaw: (Math.atan2(x, y) / R + 360) % 360, pitch: Math.asin(Math.max(-1, Math.min(1, z))) / R };
}

// 몬스터 → 화면 위치·크기 (가까울수록 커짐, 보스는 거리와 상관없이 크게)
export function project(m, view, w, h) {
  const vfov = HFOV * h / w, K = KINDS[m.k];
  const near = K.boss || m.k === 'decoy' ? 0.75 : 1 - m.dist;
  return {
    x: w / 2 + wrap(m.yaw - view.yaw) / HFOV * w,
    y: h / 2 - (m.pitch - view.pitch) / vfov * h,
    size: Math.min(w, h) * 0.3 * K.size * (0.35 + near * 0.9),
    dx: wrap(m.yaw - view.yaw),
  };
}

// 화면 가운데 조준점에 걸린 대상 (겹치면 가까운 쪽). 위쪽 30%를 맞히면 약점(치명타). 숨은 스토커는 못 맞힘
export function hitTest(objs, view, w, h) {
  let best = null;
  for (const m of objs) {
    if (m.hide) continue;
    const p = project(m, view, w, h), dx = w / 2 - p.x, dy = h / 2 - p.y;
    if (Math.abs(dx) < p.size * 0.4 && Math.abs(dy) < p.size * 0.45 && (!best || m.dist < best.m.dist)) best = { m, crit: dy < -p.size * 0.15 };
  }
  return best && { id: best.m.id, k: best.m.k, crit: best.crit && !KINDS[best.m.k].proj && best.m.k !== 'item' };
}

// 수류탄: 조준점 주변(가로 16도·세로 14도) 대상 id
export const blastIds = (mons, view) => mons.filter(m => Math.abs(wrap(m.yaw - view.yaw)) < 16 && Math.abs(m.pitch - view.pitch) < 14).map(m => m.id);

/* ----- 방장 시뮬레이션 ----- */
const goalOf = D => Math.round((8 + 3 * D.n) * D.df.goal);
export function newDungeon(n, level = 'normal') {
  const D = { stage: 0, part: 'wave', kills: 0, mons: [], items: [], nextId: 1, spawnT: 1.5, bossT: 0, hp: D_HP, n, level, df: DIFF[level] || DIFF.normal, shield: 0, wait: false, result: null, radio: { n: 0, text: '' } };
  D.goal = goalOf(D);
  return D;
}
const radio = (D, text) => (D.radio = { n: D.radio.n + 1, text });
const hurt = (D, amt) => (D.hp -= Math.round(amt * D.df.dmg * (D.shield > 0 ? 0.5 : 1)));

function spawn(D, k, rnd, extra = {}) {
  const K = KINDS[k], base = K.fly ? 12 + rnd() * 12 : -4 + rnd() * 6;
  D.mons.push({ id: D.nextId++, k, yaw: rnd() * 360, pitch: k === 'widow' ? 35 : base, base, dist: 1, drift: (rnd() - 0.5) * 20, hp: K.hp, max: K.hp, t: 0, cd: 2 + rnd() * 2, ...extra });
}
const shoot = (D, from, k, rnd) => spawn(D, k, rnd, { yaw: from.yaw, pitch: from.pitch - 1, base: from.pitch - 1, dist: Math.min(0.75, from.dist + 0.2), drift: 0 });
function spawnBoss(D, rnd) {
  const k = STAGES[D.stage].boss, [a, b] = BOSS_HP[k], hp = Math.round((a + b * D.n) * D.df.boss);
  const armor = k === 'colossus' ? Math.round((10 + 4 * D.n) * D.df.boss) : 0;
  D.part = 'boss'; D.bossT = 0; D.spawnT = 3;
  spawn(D, k, rnd, { dist: 0.25, pitch: 4, base: 4, drift: 0, hp, max: hp, armor, armorMax: armor });
  radio(D, {
    hive: '대형 신호 접근! 하이브 마더다. 졸개를 끊어 내면서 본체를 노려라!',
    phantom: '팬텀이다. 분신에 속지 마라. 진짜는 하나뿐이다!',
    colossus: '콜로서스 확인. 장갑부터 벗겨 내라. 수류탄이 효과적이다!',
    ignis: '이그니스다! 날아오는 화염구를 쏴서 떨어뜨려라!',
    gate: '게이트키퍼… 강도현이다. 모든 화력을 집중해라!',
  }[k]);
}

// 다음 작전 시작 (작전 사이 스토리가 끝난 뒤 방장이 부름)
export function nextStage(D) {
  D.stage++; D.part = 'wave'; D.kills = 0; D.mons = []; D.items = []; D.spawnT = 2.5; D.wait = false;
  D.goal = goalOf(D); D.hp = Math.min(D_HP, D.hp + D.df.heal);
}

// dt초 진행. 몬스터 이동·공격·소환. 우리 팀이 받은 피해를 돌려준다
export function stepWorld(D, dt, rnd = Math.random) {
  if (D.wait || D.result) return 0;
  const st = STAGES[D.stage], before = D.hp, sp = D.df.spd;
  D.shield = Math.max(0, D.shield - dt);
  for (const m of D.mons) {
    const K = KINDS[m.k];
    m.t += dt;
    if (K.boss || m.k === 'decoy') continue;
    if (m.k === 'spitter' && m.dist <= 0.55) { // 멈춰서 산성 덩어리를 쏨
      if ((m.cd -= dt) <= 0) { m.cd = 4 / sp; shoot(D, m, 'acid', rnd); }
    } else m.dist -= K.speed * sp * dt;
    m.yaw = (m.yaw + m.drift * dt + 360) % 360;
    if (K.fly) m.pitch = m.base + Math.sin(m.t * 2.5) * 4;
    if (m.k === 'widow') m.pitch = Math.max(m.base, m.pitch - 9 * dt); // 천장에서 내려옴
    if (m.k === 'stalker') { // 2.2초 보였다 0.8초 사라졌다가 더 가까이 나타남
      const hide = m.t % 3 > 2.2;
      if (m.hide && !hide) { m.dist -= 0.12; m.yaw = (m.yaw + (rnd() - 0.5) * 40 + 360) % 360; }
      m.hide = hide;
    }
  }
  for (const m of D.mons) if (!KINDS[m.k].boss && m.dist <= 0) hurt(D, KINDS[m.k].dmg); // 코앞까지 온 몬스터는 공격하고 사라짐
  D.mons = D.mons.filter(m => KINDS[m.k].boss || (m.dist > 0 && !(m.k === 'decoy' && m.t > 6)));
  D.items = D.items.filter(it => (it.life -= dt) > 0);

  const boss = D.mons.find(m => KINDS[m.k].boss);
  if (boss) {
    const K = KINDS[boss.k], every = K.every * D.df.rate * (boss.p2 ? 0.6 : 1);
    if ((D.bossT += dt) >= every) { // 주기적으로 공격하고 자리를 옮김
      D.bossT = 0; hurt(D, K.dmg); boss.yaw = (boss.yaw + 40 + rnd() * 80) % 360;
      if (boss.k === 'phantom') for (let i = 0; i < 2; i++) spawn(D, 'decoy', rnd, { yaw: (boss.yaw + (i ? 1 : -1) * (25 + rnd() * 30) + 360) % 360, pitch: 4, base: 4, dist: 0.3, drift: 0 });
    }
    if (boss.k === 'hive' && (boss.cd -= dt) <= 0) { boss.cd = 6 * D.df.rate; for (let i = 0; i < 2; i++) spawn(D, 'crawler', rnd, { yaw: (boss.yaw + (rnd() - 0.5) * 40 + 360) % 360, dist: 0.8 }); }
    if ((boss.k === 'ignis' || (boss.k === 'gate' && boss.p2)) && (boss.cd -= dt) <= 0) { boss.cd = 3.5 * D.df.rate; shoot(D, boss, 'fireball', rnd); }
  }

  const minions = D.mons.filter(m => !KINDS[m.k].boss && !KINDS[m.k].proj && m.k !== 'decoy').length;
  const cap = (D.part === 'boss' ? 2 + (D.n >> 1) : 2 + D.n) + D.df.cap + (boss?.p2 ? 2 : 0);
  if ((D.spawnT -= dt) <= 0 && minions < cap && (D.part === 'boss' || D.kills + minions < D.goal)) {
    D.spawnT = (D.part === 'boss' ? 4 : 1.6) / sp;
    spawn(D, st.kinds[rnd() * st.kinds.length | 0], rnd);
  }
  D.hp = Math.max(0, D.hp);
  if (!D.hp) D.result = 'wipe';
  return before - D.hp;
}

function dropItem(D, m, rnd) {
  if (rnd() >= D.df.drop) return;
  let r = rnd() * Object.values(ITEMS).reduce((s, x) => s + x.w, 0), t;
  for (t in ITEMS) if ((r -= ITEMS[t].w) < 0) break;
  D.items.push({ id: D.nextId++, k: 'item', t, yaw: m.yaw, pitch: Math.max(-2, m.pitch), dist: 0.45, life: 9 });
}

// 명중 처리 (amt = 피해량). { killed, k } 또는 이미 없는 대상이면 null
export function damage(D, id, amt, rnd = Math.random) {
  const m = D.mons.find(x => x.id === id);
  if (!m || D.result || D.wait) return null;
  const K = KINDS[m.k];
  if (m.armor > 0) { m.armor = Math.max(0, m.armor - amt); if (!m.armor) radio(D, '장갑 파괴! 지금이다, 몸통을 노려라!'); return { killed: false, k: m.k }; }
  m.hp -= amt;
  if (m.k === 'gate' && !m.p2 && m.hp <= m.max / 2) { m.p2 = true; m.cd = 1; radio(D, '균열이 폭주한다! 버텨라, 거의 다 왔다!'); }
  if (m.hp > 0) return { killed: false, k: m.k };
  D.mons = D.mons.filter(x => x !== m);
  if (K.boss) {
    D.mons = [];
    if (D.stage === STAGES.length - 1) D.result = 'clear'; else D.wait = true; // 작전 사이 스토리 대기
  } else if (!K.proj && m.k !== 'decoy') {
    dropItem(D, m, rnd);
    if (D.part === 'wave' && ++D.kills >= D.goal) spawnBoss(D, rnd);
  }
  return { killed: true, k: m.k };
}

// 아이템 줍기 (쏴서 획득). 팀 아이템은 바로 적용. 아이템 종류 또는 null
export function pickup(D, id) {
  const it = D.items.find(x => x.id === id);
  if (!it || D.result) return null;
  D.items = D.items.filter(x => x !== it);
  if (it.t === 'med') D.hp = Math.min(D_HP, D.hp + 150);
  if (it.t === 'shield') D.shield = 10;
  return it.t;
}
