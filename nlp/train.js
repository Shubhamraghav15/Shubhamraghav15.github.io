// Trains the "Ask about me" intent model.  Run: node nlp/train.js
// 1. Expands the seed questions in intents.js (third person -> "you", filler, typos, tech/company slots).
// 2. Trains multinomial logistic regression (softmax) with Adam + L2 on word, word-pair and char-trigram features.
// 3. Reports accuracy on a held-out split and on the hand-written test questions (never seen in training).
// 4. Prunes and quantizes the weights to assets/intent-model.json, which chat.js loads in the browser.
const fs = require("fs");
const path = require("path");
const { INTENTS, TECH_FILL, COMPANY_FILL } = require("./intents.js");
const { feats, T } = require("../chat.js");

// ---------- deterministic randomness so every run gives the same model
let seed = 42;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- augmentation
const PREFIX = ["", "", "", "can you tell me ", "i want to know ", "quick question ", "hey ", "so ", "could you share ", "please tell me ", "i was wondering ", "tell me "];
const SUFFIX = ["", "", "", "?", " please", " ?", " thanks"];
const SUBJECT = [["he", "subham"], ["his", "subham's"], ["him", "subham"], ["he", "you"], ["his", "your"], ["him", "you"], ["has he", "have you"], ["is he", "are you"], ["does he", "do you"]];
function typo(w) {
  if (w.length < 5 || rnd() < 0.5) return w;
  const i = 1 + Math.floor(rnd() * (w.length - 2)), r = rnd();
  if (r < 0.33) return w.slice(0, i) + w.slice(i + 1);                    // drop a letter
  if (r < 0.66) return w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2);   // swap two
  return w.slice(0, i) + w[i] + w.slice(i);                                // double a letter
}
function variants(q, n) {
  const out = new Set([q]);
  for (let k = 0; out.size < n && k < n * 6; k++) {
    let s = q;
    if (rnd() < 0.35) { const [a, b] = pick(SUBJECT); s = s.replace(new RegExp("\\b" + a + "\\b"), b); }
    if (rnd() < 0.25) s = s.split(" ").map(typo).join(" ");
    s = pick(PREFIX) + s + pick(SUFFIX);
    out.add(s.trim());
  }
  return [...out];
}
function fill(q) {
  return q.replace(/\{T\}/g, () => pick(TECH_FILL)).replace(/\{C\}/g, () => pick(COMPANY_FILL));
}

// ---------- hand-written test questions (tests/chat.test.js) as an unseen evaluation set
function heldOutFromTests() {
  const cases = require("../tests/cases.js").CASES;
  const ids = new Set(T.map((t) => t.id));
  const { TECH, UNKNOWN } = require("../chat.js");
  const aliases = [...TECH, ...UNKNOWN].flatMap((t) => t[1]);
  const hasTech = (q) => aliases.some((a) => (" " + q.toLowerCase().replace(/[^a-z0-9+#. ]/g, " ") + " ").includes(" " + a + " "));
  return cases.filter(([q, e]) => q && !e.includes("+") && e !== "fallback" && !/20[12][0-9]/.test(q))
    .map(([q, e]) => {
      const ok = new Set(e.split("|").map((x) => (x.startsWith("tech:") || x.startsWith("unknown:") ? "tech_query" : x)));
      if (hasTech(q)) ok.add("tech_query");                       // a single tool name: the tech lookup answers it
      if (/ (at|for) [a-z]+$/.test(" " + q.toLowerCase())) ok.add("company_query");
      return [q, ok, hasTech(q)];
    });
}

// ---------- build the dataset
const labels = Object.keys(INTENTS);
const L = labels.length;
let rows = [];
for (const [label, seeds] of Object.entries(INTENTS)) {
  for (const s of seeds) {
    const reps = /\{[TC]\}/.test(s) ? 3 : 1;
    for (let r = 0; r < reps; r++) for (const v of variants(fill(s), 10)) rows.push([v, labels.indexOf(label)]);
  }
}
rows = shuffle(rows);
const split = Math.floor(rows.length * 0.9);
const train = rows.slice(0, split), dev = rows.slice(split);

// ---------- vocabulary (features seen at least twice)
const count = new Map();
for (const [q] of train) feats(q).forEach((_, k) => count.set(k, (count.get(k) || 0) + 1));
const vocab = new Map([...count].filter(([, c]) => c >= 3).map(([k], i) => [k, i]));
const V = vocab.size;
const vec = (q) => {
  const f = feats(q); let n2 = 0; f.forEach((v) => (n2 += v * v));
  const s = 1 / Math.sqrt(n2 || 1), idx = [], val = [];
  f.forEach((v, k) => { const i = vocab.get(k); if (i !== undefined) { idx.push(i); val.push(v * s); } });
  return [idx, val];
};
const X = train.map(([q, y]) => [...vec(q), y]);

// ---------- softmax regression, Adam, L2
const W = new Float32Array(V * L), b = new Float32Array(L);
const mW = new Float32Array(V * L), vW = new Float32Array(V * L), mb = new Float32Array(L), vb = new Float32Array(L);
const lr = 0.05, l2 = 1e-5, B1 = 0.9, B2 = 0.999, EPOCHS = 30;
let step = 0;
function forward(idx, val) {
  const z = Float32Array.from(b);
  for (let n = 0; n < idx.length; n++) { const o = idx[n] * L, x = val[n]; for (let c = 0; c < L; c++) z[c] += W[o + c] * x; }
  let m = -Infinity; for (const v of z) m = Math.max(m, v);
  let s = 0; for (let c = 0; c < L; c++) { z[c] = Math.exp(z[c] - m); s += z[c]; }
  for (let c = 0; c < L; c++) z[c] /= s;
  return z;
}
function trainEpochs(epochs, mask) {
  for (let ep = 0; ep < epochs; ep++) {
    shuffle(X);
    let loss = 0;
    for (const [idx, val, y] of X) {
      const p = forward(idx, val);
      loss -= Math.log(p[y] + 1e-9);
      step++;
      const c1 = 1 - Math.pow(B1, step), c2 = 1 - Math.pow(B2, step);
      for (let c = 0; c < L; c++) {
        const g = p[c] - (c === y ? 1 : 0);
        mb[c] = B1 * mb[c] + (1 - B1) * g; vb[c] = B2 * vb[c] + (1 - B2) * g * g;
        b[c] -= (lr * (mb[c] / c1)) / (Math.sqrt(vb[c] / c2) + 1e-8);
        for (let n = 0; n < idx.length; n++) {
          const k = idx[n] * L + c;
          if (mask && !mask[k]) continue;
          const gw = g * val[n] + l2 * W[k];
          mW[k] = B1 * mW[k] + (1 - B1) * gw; vW[k] = B2 * vW[k] + (1 - B2) * gw * gw;
          W[k] -= (lr * (mW[k] / c1)) / (Math.sqrt(vW[k] / c2) + 1e-8);
        }
      }
    }
    if (ep % 5 === 4 || ep === epochs - 1) console.log(`${mask ? "fine-tune" : "epoch"} ${ep + 1}  loss ${(loss / X.length).toFixed(4)}`);
  }
}
trainEpochs(EPOCHS);

// prune: each feature keeps only its strongest few class weights, then fine-tune what's left
const TOPK = +(process.env.TOPK || 4);
const mask = new Uint8Array(V * L);
for (let i = 0; i < V; i++) {
  const order = [...Array(L).keys()].sort((p, q) => Math.abs(W[i * L + q]) - Math.abs(W[i * L + p]));
  for (let c = 0; c < L; c++) if (order.indexOf(c) < TOPK) mask[i * L + c] = 1; else W[i * L + c] = 0;
}
step = 0; mW.fill(0); vW.fill(0); mb.fill(0); vb.fill(0);
trainEpochs(+(process.env.FT || 15), mask);

// ---------- export: prune tiny weights, quantize to integers
const Q = 10, keep = 0.05, w = {};
const inv = [...vocab.keys()];
let kept = 0;
for (let i = 0; i < V; i++) {
  // each feature keeps only its strongest few class weights: most of the signal, a fraction of the size
  const top = [];
  for (let c = 0; c < L; c++) { const x = W[i * L + c]; if (Math.abs(x) >= keep) top.push([c, x]); }
  top.sort((p, q) => Math.abs(q[1]) - Math.abs(p[1]));
  const row = [];
  for (const [c, x] of top.slice(0, TOPK)) { row.push(c, Math.round(x * Q)); kept++; }
  if (row.length) w[inv[i]] = row;
}
const model = { version: 1, trained: new Date().toISOString().slice(0, 10), q: Q, labels, bias: [...b].map((x) => +x.toFixed(3)), w };
const out = path.join(__dirname, "../assets/intent-model.json");
fs.writeFileSync(out, JSON.stringify(model));

// ---------- evaluate the exported (pruned, quantized) model
const { setModel, predict } = require("../chat.js");
setModel(model);
const hit = (q, y) => (typeof y === "number" ? predict(q).top === labels[y] : y.has(predict(q).top));
const acc = (set) => set.filter(([q, y]) => hit(q, y)).length / set.length;
const all = heldOutFromTests();
// questions naming a tool are routed by tool detection, not the intent model: score that separately
const held = all.filter((x) => !x[2]), toolQs = all.filter((x) => x[2]);
const miss = held.filter(([q, y]) => !hit(q, y));
const { answer } = require("../chat.js");
const toolOk = toolQs.filter(([q]) => ["tech", "unknown"].includes(answer(q).kind) || answer(q).kind === "topic").length;
console.log(`\n${train.length} training examples, ${labels.length} intents, ${V} features, ${kept} weights kept`);
console.log(`model file: ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
console.log(`intent accuracy, held-out 10% of training data: ${(acc(dev) * 100).toFixed(1)}%`);
console.log(`intent accuracy, unseen hand-written questions: ${(acc(held) * 100).toFixed(1)}% (${held.length - miss.length}/${held.length})`);
console.log(`tool questions answered by tool detection:     ${toolOk}/${toolQs.length}`);
if (process.argv.includes("--misses")) miss.forEach(([q, y]) => console.log(`  ${q.padEnd(44)} want ${[...y].join("|").padEnd(12)} got ${predict(q).top} ${predict(q).p.toFixed(2)}`));
