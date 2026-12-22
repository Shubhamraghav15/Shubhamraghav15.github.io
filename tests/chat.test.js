// Run: node tests/chat.test.js
// Every case is [question, expected]. Expected is a topic id ("payments"), "tech:Name", "unknown:Name",
// "fallback", or "a+b" for a two-part answer. A case passes when the assistant's answer covers it.
const { answer, T, setModel } = require("../chat.js");
// the trained intent model (node nlp/train.js); NO_MODEL=1 tests the keyword matcher alone
if (!process.env.NO_MODEL) setModel(require("../assets/intent-model.json"));

const { CASES } = require("./cases.js");

// follow-up flow: context carries the last topic
const FLOWS = [
  [["tell me about betternotes", "tell me more"], ["betternotes", "payments"]],
  [["leadership", "what else"], ["lead", "delimp"]],
  [["stack", "ok"], ["stack", "ack"]],
  [["more"], ["intro"]],
];

let pass = 0, fail = 0;
const ok = (res, exp) => {
  if (exp.includes("|")) return exp.split("|").some((e) => ok(res, e)); // either answer is right
  if (exp === "fallback") return res.kind === "fallback";
  if (exp === "ack") return res.kind === "ack";
  if (exp.startsWith("tech:")) return res.kind === "tech" && res.ids.includes(exp.slice(5));
  if (exp.startsWith("unknown:")) return res.kind === "unknown" && res.ids.includes(exp.slice(8));
  if (exp.includes("+")) return exp.split("+").every((id) => res.ids.includes(id) || res.html.includes(T.find((t) => t.id === id).a.slice(0, 40)));
  const t = T.find((x) => x.id === exp);
  if (!t) throw new Error("no topic " + exp);
  return res.ids.includes(exp) || res.html.includes(t.a.slice(0, 60));
};
for (const [q, exp] of CASES) {
  const res = answer(q);
  if (ok(res, exp)) pass++; else { fail++; console.log(`FAIL  ${JSON.stringify(q.slice(0, 60))}  expected ${exp}, got ${res.kind}:${res.ids.join(",")}`); }
}
for (const [qs, exps] of FLOWS) {
  let ctx = {};
  qs.forEach((q, i) => {
    const res = answer(q, ctx); ctx = { last: res.last };
    if (ok(res, exps[i])) pass++; else { fail++; console.log(`FAIL  flow ${JSON.stringify(qs)} step ${i}: expected ${exps[i]}, got ${res.kind}:${res.ids.join(",")}`); }
  });
}
// every answer must be safe HTML from the knowledge base, never the visitor's text
const inj = answer("<img src=x onerror=alert(1)>");
if (inj.html.includes("onerror")) { fail++; console.log("FAIL  visitor text leaked into an answer"); } else pass++;

console.log(`\n${pass} passed, ${fail} failed, ${CASES.length} questions + ${FLOWS.length} follow-up flows`);
process.exit(fail ? 1 : 0);
