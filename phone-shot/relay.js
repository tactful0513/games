// 폰끼리 직접 연결이 막힐 때(서로 다른 데이터망 등) 쓰는 예비 통로.
// 가입·키가 필요 없는 공개 MQTT 서버를 거치고, 내용은 연결마다 새로 만든 키(ECDH → AES-GCM)로 암호화한다.
// ponytail: 공개 서버라 속도·가동 보장이 없음. 자주 막히면 전용 중계 서버로 BROKERS만 교체.
export const BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const base = code => `phoneshot/v2/${code}`;
const DEAD = 30000, STATE_GAP = 250, MAX_LINKS = 30;
const EC = { name: 'ECDH', namedCurve: 'P-256' };
const HOST = 1, GUEST = 2;
let lib;
const load = () => lib ??= import('https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.esm.js').then(m => m.default ?? m).catch(e => { lib = null; throw e; });
const open = async url => (await load()).connect(url, { keepalive: 15, reconnectPeriod: 2000, connectTimeout: 8000, resubscribe: false, queueQoSZero: false });
const pack = (type, bytes) => { const o = new Uint8Array(bytes.length + 1); o[0] = type; o.set(bytes, 1); return o; };

// PeerJS 연결과 같은 모양(open, send, close, on)의 연결 하나
export class Link {
  constructor(side, put) {
    this.side = side; this.put = put; this.open = false; this.relay = true; this.seen = Date.now();
    this.h = {}; this.nOut = 0; this.nIn = -1; this.out = this.in = Promise.resolve();
    this.pair = crypto.subtle.generateKey(EC, false, ['deriveKey']);
    this.pub = this.pair.then(async k => new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey)));
  }
  on(ev, fn) { (this.h[ev] ??= []).push(fn); return this; }
  emit(ev, x) { this.h[ev]?.forEach(f => f(x)); }
  async handshake(theirPub) {
    const pub = await crypto.subtle.importKey('raw', theirPub, EC, false, []);
    this.key = await crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, (await this.pair).privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    this.open = true; this.seen = Date.now(); this.emit('open');
  }
  send(m) {
    if (!this.open) return;
    if (m.t !== 'state') return this.raw(m);
    // 던전 상태는 초당 5번 넘게 나올 수 있어 최신 것만 0.25초 간격으로
    this.last = m;
    this.timer ??= setTimeout(() => { this.timer = null; if (this.last) this.raw(this.last); this.last = null; }, Math.max(0, STATE_GAP - (Date.now() - (this.sentAt || 0))));
  }
  raw(m) {
    this.sentAt = Date.now();
    const iv = new Uint8Array(12); iv[0] = this.side; new DataView(iv.buffer).setUint32(8, this.nOut++);
    const text = new TextEncoder().encode(JSON.stringify(m));
    this.out = this.out.then(async () => {
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, text));
      const p = new Uint8Array(12 + ct.length); p.set(iv); p.set(ct, 12); this.put(pack(1, p));
    }).catch(() => {});
  }
  receive(p) {
    this.in = this.in.then(async () => {
      if (!this.open || p.length < 13) return;
      const iv = p.slice(0, 12), n = new DataView(iv.buffer).getUint32(8);
      if (iv[0] !== 3 - this.side || n <= this.nIn) return; // 되돌려 보낸 것·재전송된 것은 버림
      const m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, this.key, p.slice(12))));
      this.nIn = n; this.seen = Date.now();
      if (m.t === 'bye') return this.end();
      if (m.t !== 'ping') this.emit('data', m);
    }).catch(() => {});
  }
  close() { if (this.open) this.raw({ t: 'bye' }); this.out.then(() => this.end()); }
  end() { if (this.over) return; this.over = true; this.open = false; clearTimeout(this.timer); this.emit('close'); }
}

// 방장: 모든 중계 서버에서 기다림. onLink(link)는 PeerJS의 'connection'과 같은 역할
export async function hostRelay(code, onLink) {
  const links = new Map(), clients = [];
  setInterval(() => links.forEach((l, id) => { if (l.over || Date.now() - l.seen > DEAD) { l.end(); links.delete(id); } }), 2000);
  await Promise.all(BROKERS.map(async url => {
    const c = await open(url); clients.push(c);
    c.on('error', () => {});
    c.on('connect', () => c.subscribe(`${base(code)}/h/+`));
    c.on('message', async (topic, buf) => {
      const cid = topic.split('/').pop(), id = url + cid, p = new Uint8Array(buf);
      let l = links.get(id);
      if (p[0] === 1) return l?.receive(p.slice(1));
      if (p[0] !== 0) return;
      if (!l) {
        if (links.size >= MAX_LINKS) return;
        l = new Link(HOST, b => c.publish(`${base(code)}/g/${cid}`, b)); links.set(id, l);
        try { await l.handshake(p.slice(1)); } catch { l.end(); return; }
        onLink(l);
      }
      if (l.open) l.put(pack(0, await l.pub));
    });
  }));
  return { refresh: () => clients.forEach(c => c.end(true, () => c.reconnect())) }; // 다른 앱에 다녀온 뒤 새로 접속
}

// 참가자: 모든 중계 서버에 동시에 두드려 먼저 대답한 쪽을 씀 (하나가 고장 나도 바로 연결)
export function joinRelay(code) {
  const cid = crypto.randomUUID().replace(/-/g, ''), topic = `${base(code)}/h/${cid}`, clients = [];
  let used = null, ping;
  const l = new Link(GUEST, b => used.publish(topic, b));
  l.on('close', () => { clearInterval(hello); clearInterval(ping); setTimeout(() => clients.forEach(c => c.end(true)), 300); });
  const hi = async c => { const k = await l.pub; if (!used && !l.over && c.connected) c.publish(topic, pack(0, k)); };
  const hello = setInterval(() => clients.forEach(hi), 2000);
  BROKERS.forEach(url => open(url).then(c => {
    if (l.over || used) return c.end(true);
    clients.push(c);
    c.on('error', () => {});
    c.on('connect', () => c.subscribe(`${base(code)}/g/${cid}`, () => hi(c)));
    c.on('message', async (_, buf) => {
      const p = new Uint8Array(buf);
      if (p[0] === 1) return c === used && l.receive(p.slice(1));
      if (p[0] !== 0 || used || l.over) return;
      used = c;
      try { await l.handshake(p.slice(1)); } catch { used = null; return; }
      clearInterval(hello); clients.forEach(x => x !== c && x.end(true));
      ping = setInterval(() => l.raw({ t: 'ping' }), 3000);
    });
  }).catch(() => {})); // 못 불러오면 joinRoom의 제한 시간이 처리
  return l;
}
