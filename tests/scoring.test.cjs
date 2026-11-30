// Run: node tests/scoring.test.js
const assert = require("assert");
const { computeDerived } = require("../src/lib/intake/scoring.cjs");

// 1. Nothing answered
let d = computeDerived({});
assert.strictEqual(d.tier, "routine"); assert.strictEqual(d.level, "none");

// 2. Suicidal thoughts with intent => urgent
d = computeDerived({ t_wish: "yes", t_think: "yes", t_intent: "yes", t_safe: "yes" });
assert.strictEqual(d.tier, "urgent"); assert.strictEqual(d.level, "urgent");

// 3. Thoughts but says not safe => urgent
d = computeDerived({ t_wish: "no", t_think: "yes", t_safe: "unsure" });
assert.strictEqual(d.tier, "urgent");

// 4. Declined to answer => review
d = computeDerived({ t_wish: "skip", t_think: "no" });
assert.strictEqual(d.tier, "review"); assert.strictEqual(d.level, "review");

// 5. PHQ-9 item 9 above zero => review
d = computeDerived({ t_wish: "no", t_think: "no", phq9: "1" });
assert.strictEqual(d.tier, "review");

// 6. A hidden follow-up must not count: "method" answer is ignored when ideation is no
d = computeDerived({ t_wish: "no", t_think: "no", t_how: "yes" });
assert.strictEqual(d.tier, "routine");

// 7. Scales: PHQ-9 total 15 => high; bands
const phq = {}; for (let i = 1; i <= 9; i++) phq["phq" + i] = i <= 5 ? "3" : "0"; // 15, item 9 = 0
d = computeDerived(Object.assign({ t_wish: "no", t_think: "no" }, phq));
assert.strictEqual(d.phq9, 15); assert.strictEqual(d.phq9Band, "moderately severe"); assert.strictEqual(d.level, "high");

// 8. Severe concern => high
d = computeDerived({ t_wish: "no", t_think: "no", concerns: ["anx"], sev_anx: "4", dur_anx: "4" });
assert.strictEqual(d.level, "high");

console.log("scoring.test.js: all checks passed");
