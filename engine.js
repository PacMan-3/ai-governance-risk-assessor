"use strict";
const Assess = (() => {
  // Each factor is ordinal. Weights and gates are fictional internal policy, never a legal classification.
  const factors = [
    [
      "data",
      "Data sensitivity",
      "What will enter the system?",
      20,
      [
        "Public or synthetic",
        "Internal business data",
        "Confidential or personal",
        "Highly sensitive records",
      ],
      "Minimize source data",
      "Data owner",
      "Map",
      "Document the fields retained after filtering. Test redaction on representative examples.",
    ],
    [
      "channel",
      "Processing environment",
      "Where does processing happen?",
      12,
      [
        "Isolated internal service",
        "Approved private tenant",
        "Reviewed external service",
        "Unapproved external service",
      ],
      "Verify the service boundary",
      "Security",
      "Govern",
      "Document the approved deployment and who can access prompts, outputs and logs.",
    ],
    [
      "retention",
      "Retention & reuse",
      "How can the provider use inputs?",
      12,
      [
        "No retention or reuse",
        "Fixed retention, no training",
        "Limited secondary use",
        "Unknown or unrestricted reuse",
      ],
      "Limit retention and reuse",
      "Procurement",
      "Govern",
      "Obtain service-specific terms covering retention, deletion, training and subprocessors.",
    ],
    [
      "impact",
      "Business impact",
      "What depends on the output?",
      16,
      [
        "Personal drafting",
        "Internal operations",
        "Customer-facing service",
        "Consequential individual decisions",
      ],
      "Assess the impact of errors",
      "Business owner",
      "Map",
      "Record affected groups, potential harm, alternatives and a route for appeal.",
    ],
    [
      "oversight",
      "Human oversight",
      "Who checks the result?",
      14,
      [
        "Reviewer before each use",
        "Reviewer before release",
        "Sample checks only",
        "No human review",
      ],
      "Test human intervention",
      "Operations",
      "Manage",
      "Show that a reviewer can stop or correct the output before a consequential action.",
    ],
    [
      "quality",
      "Model assurance",
      "How has quality been evaluated?",
      10,
      [
        "Independent evaluation",
        "Documented internal tests",
        "Vendor claims only",
        "No evaluation",
      ],
      "Evaluate quality and bias",
      "Model owner",
      "Measure",
      "Record representative test cases, error rates by group, limitations and a stop criterion.",
    ],
    [
      "review",
      "Privacy & obligations",
      "What is the review status?",
      8,
      [
        "Reviewed with evidence",
        "Initial screening complete",
        "Review pending",
        "Requirements unknown",
      ],
      "Document applicable obligations",
      "Privacy lead",
      "Govern",
      "Record the privacy review, decision rationale, notices and unresolved questions.",
    ],
    [
      "leak",
      "Output exposure",
      "Where can outputs go?",
      8,
      [
        "Isolated test workspace",
        "Restricted internal users",
        "Approved external recipients",
        "Unrestricted distribution",
      ],
      "Restrict output sharing",
      "Security",
      "Manage",
      "Verify output filtering, authorized recipients, logging and an incident escalation path.",
    ],
  ].map(([id, label, question, weight, choices, control, owner, fn, task]) => ({
    id,
    label,
    question,
    weight,
    choices,
    control,
    owner,
    fn,
    task,
  }));
  function check(ok, message) {
    if (!ok) throw Error(message);
  }
  const text = (x, n) =>
    typeof x === "string" &&
    x.length <= n &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(x);
  const validDate = (d) =>
    typeof d === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d;
  function validate(c) {
    check(c?.format === "ai-review-v1", "Choose a saved AI review JSON file.");
    for (const [k, n] of Object.entries({
      name: 90,
      owner: 80,
      purpose: 500,
      notes: 800,
    }))
      check(text(c[k], n), "Invalid " + k + " field.");
    check(validDate(c.date) && validDate(c.next), "Check both review dates.");
    for (const f of factors) {
      const v = c.answers?.[f.id],
        s = c.controls?.[f.id];
      check(
        v === null || (Number.isInteger(v) && v >= 0 && v <= 3),
        "Invalid response for " + f.label,
      );
      check(
        ["Unverified", "Partial", "Verified"].includes(s?.status) &&
          text(s?.evidence, 180),
        "Check the safeguard for " + f.label,
      );
    }
    return c;
  }
  function calculate(c) {
    validate(c);
    const a = c.answers;
    const gaps = [];
    if (!c.name.trim() || !c.owner.trim() || !c.purpose.trim())
      gaps.push("Provide a use case, accountable team and purpose.");
    if (c.next <= c.date)
      gaps.push("Set the next review after the assessment date.");
    const rows = factors.map((f) => {
      const value = a[f.id],
        s = c.controls[f.id];
      const verified = s.status === "Verified" && !!s.evidence.trim();
      if (value === null) gaps.push("Complete " + f.label.toLowerCase() + ".");
      if (s.status === "Verified" && !verified)
        gaps.push("Add evidence for " + f.control.toLowerCase() + ".");
      if (f.id === "review" && value === 0 && !verified)
        gaps.push(
          "Support the completed privacy review with a verified reference.",
        );
      const before = value === null ? null : (f.weight * value) / 3;
      return {
        ...f,
        value,
        answer: f.choices[value] ?? "Unanswered",
        ...s,
        verified,
        before,
        after: before === null ? null : before * (verified ? 0.5 : 1),
      };
    });
    const complete = rows.every((r) => r.value !== null);
    const sum = (k) =>
      complete ? Math.round(rows.reduce((total, r) => total + r[k], 0)) : null;
    const inherent = sum("before"),
      residual = sum("after");
    const gates = [];
    if (a.data >= 2 && a.channel === 3)
      gates.push(
        "Confidential data would enter an unapproved service. Move to an approved environment or remove sensitive inputs.",
      );
    if (a.data >= 2 && a.retention === 3)
      gates.push(
        "Retention or reuse of sensitive inputs is unresolved. Confirm the terms or restrict the pilot to synthetic data.",
      );
    if (a.impact === 3 && a.oversight >= 2)
      gates.push(
        "Consequential decisions need a reviewer before action. Sample checks are insufficient.",
      );
    if (a.impact >= 2 && a.quality === 3)
      gates.push(
        "Customer-facing or consequential use needs a documented evaluation before a pilot.",
      );
    if (a.data >= 2 && a.leak === 3)
      gates.push(
        "Unrestricted sharing could expose sensitive data. Restrict the output audience.",
      );
    if (a.impact === 3 && a.review !== 0)
      gates.push(
        "Finish the specialist impact and privacy review for consequential use.",
      );
    const reasons = [...gaps, ...gates];
    const decision = gaps.length
      ? "Incomplete"
      : gates.length || residual >= 60
        ? "Hold"
        : residual >= 30 || a.impact === 3 || a.data === 3
          ? "Conditional pilot"
          : "Ready for review";
    const guidance = {
      Hold: "Pause the rollout. Resolve blocking conditions and reassess the remaining exposure.",
      "Conditional pilot":
        "Limit the pilot to a defined audience and obtain sign-off on the outstanding actions.",
      "Ready for review":
        "Send the case to the accountable owner for a decision. Monitor changes in scope.",
      Incomplete:
        "Complete the outstanding fields before requesting a decision.",
    };
    const actions = rows
      .filter((r) => r.value > 0 && !r.verified)
      .sort((x, y) => y.after - x.after);
    return {
      rows,
      inherent,
      residual,
      decision,
      actions,
      reasons,
      gaps,
      gates,
      guidance: guidance[decision],
    };
  }
  // Markdown exports render user text as plain text rather than active markup.
  function markdown(c) {
    const m = calculate(c);
    const safe = (v) =>
      String(v)
        .replace(/\s+/g, " ")
        .replace(/[\\\x60*_{}\[\]()<>|#!~]/g, "\\$&");
    const lines = [
      "# " + safe(c.name || "Draft use case"),
      "",
      "**" + m.decision + "** · " + c.date + " · Review by " + c.next,
      "",
      "Accountable team • " + safe(c.owner),
      "",
      safe(c.purpose),
      "",
      m.guidance,
      "",
      "Inherent " +
        (m.inherent ?? "pending") +
        " / 100 · Residual " +
        (m.residual ?? "pending") +
        " / 100",
      "",
      "## Checks before release",
      "",
      ...(m.reasons.length
        ? m.reasons.map((v) => "- " + v)
        : [
            "No blocking rules triggered. Apply the score thresholds and manual review policy.",
          ]),
      "",
      "## Evidence and scoring",
      "",
      "| Dimension | Response | Weight | Initial | Remaining | Status | Evidence |",
      "|---|---|---:|---:|---:|---|---|",
      ...m.rows.map((r) =>
        [
          "",
          r.label,
          r.answer,
          r.weight,
          r.before?.toFixed(2) ?? "—",
          r.after?.toFixed(2) ?? "—",
          r.status,
          safe(r.evidence || "—"),
          "",
        ]
          .join(" | ")
          .trim(),
      ),
      "",
      "## Treatment plan",
      "",
      ...m.actions.map(
        (r) => "- **" + r.owner + "** (" + r.fn + ") — " + r.task,
      ),
      ...(!m.actions.length
        ? ["Revisit when the system, data or intended use changes."]
        : []),
      "",
      "## Reviewer notes",
      "",
      safe(c.notes || "No notes recorded."),
      "",
      "Weights total 100. Each selected level contributes weight × level / 3. A verified safeguard with a reference halves its contribution. Round once after summing. Hold at 60 or above, consider a conditional pilot at 30 to 59, otherwise route for review. Mandatory holds take precedence. Highly sensitive or consequential cases require at least a conditional pilot review.",
      "",
      "Illustrative intake policy v1. No automated approval, compliance certification or legal conclusion. See README.md for policy, scope and sources.",
    ];
    return lines.join("\n") + "\n";
  }
  return { validate, calculate, markdown, factors, validDate };
})();
if (typeof module !== "undefined") module.exports = Assess;
