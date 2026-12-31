const test = require("node:test"),
  assert = require("node:assert/strict");
const { calculate, validate, markdown, factors } = require("../engine");
const cases = require("../examples");
test("documented assessment produces the included decision brief", () => {
  const example = require("../examples/application-review.json");
  const brief = require("node:fs").readFileSync(
    require("node:path").join(__dirname, "../examples/decision-brief.md"),
    "utf8",
  );
  assert.equal(markdown(example), brief.replaceAll("\r\n", "\n"));
  example.answers.oversight = 0;
  const reviewed = calculate(example);
  assert.equal(reviewed.residual, 19);
  assert.equal(reviewed.decision, "Conditional pilot");
});
test("100 weighted points and reproducible intake decisions", () => {
  assert.equal(
    factors.reduce((s, f) => s + f.weight, 0),
    100,
  );
  assert.deepEqual(
    cases.map((c) => {
      const r = calculate(c);
      return [r.inherent, r.residual, r.decision];
    }),
    [
      [62, 60, "Hold"],
      [41, 37, "Conditional pilot"],
      [10, 8, "Ready for review"],
      [33, 33, "Hold"],
      [null, null, "Incomplete"],
    ],
  );
});
test("evidence is required and controls do not override holds", () => {
  const c = structuredClone(cases[0]);
  c.controls.data.status = "Verified";
  assert.equal(calculate(c).decision, "Incomplete");
  assert.equal(calculate(c).residual, 60);
  for (const f of factors)
    c.controls[f.id] = { status: "Verified", evidence: "Reviewed sample" };
  const result = calculate(c);
  assert.equal(result.residual, 31);
  assert.equal(result.decision, "Hold");
  assert.equal(result.gates.length, 2);
});
test("a new review starts blank and never implies low risk", () => {
  assert.equal(calculate(cases[4]).residual, null);
  const c = structuredClone(cases[2]);
  c.next = c.date;
  assert.equal(calculate(c).decision, "Incomplete");
  c.date = "2026-09-31";
  assert.throws(() => validate(c));
});
test("tampered score, invalid response, malformed evidence", () => {
  const c = structuredClone(cases[0]);
  c.residual = 0;
  assert.equal(calculate(c).residual, 60);
  c.answers.quality = -1;
  assert.throws(() => calculate(c));
  c.answers.quality = 1.2;
  assert.throws(() => calculate(c));
  c.answers.quality = 0;
  delete c.controls.leak;
  assert.throws(() => calculate(c));
});
test("sensitive inputs and consequential uses cannot receive unrestricted routing", () => {
  const c = structuredClone(cases[2]);
  c.answers.data = 3;
  assert.equal(calculate(c).decision, "Conditional pilot");
  c.answers.leak = 3;
  assert.equal(calculate(c).decision, "Hold");
  c.answers.data = 0;
  c.answers.leak = 0;
  c.answers.impact = 3;
  c.answers.review = 1;
  assert.equal(calculate(c).decision, "Hold");
  c.answers.review = 0;
  c.answers.quality = 3;
  assert.equal(calculate(c).decision, "Hold");
});
test("review markdown has reference and escapes markup", () => {
  const c = structuredClone(cases[1]);
  c.notes = "<span> | # Test";
  assert.ok(!markdown(c).includes("<span>"));
  assert.match(markdown(c), /SEC-6/);
  assert.match(markdown(c), /Conditional pilot/);
});
