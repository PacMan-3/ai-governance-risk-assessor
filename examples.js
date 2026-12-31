"use strict";
const cases = (() => {
  const model = typeof module === "undefined" ? Assess : require("./engine");
  function make(name, owner, purpose, levels, verified = {}) {
    return {
      format: "ai-review-v1",
      name,
      owner,
      purpose,
      date: "2026-09-30",
      next: "2026-12-15",
      notes: "",
      answers: Object.fromEntries(
        model.factors.map((f, i) => [f.id, levels[i] ?? null]),
      ),
      controls: Object.fromEntries(
        model.factors.map((f) => [
          f.id,
          {
            status: verified[f.id] ? "Verified" : "Unverified",
            evidence: verified[f.id] || "",
          },
        ]),
      ),
    };
  }
  const blank = make("", "", "", []);
  const today = new Date();
  const asDate = (offset) =>
    new Date(
      Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() + offset),
    )
      .toISOString()
      .slice(0, 10);
  blank.date = asDate(0);
  blank.next = asDate(90);
  return [
    make(
      "Client document summarizer",
      "Client operations",
      "Draft internal case summaries from confidential customer documents using an external AI assistant. Staff check every summary before release.",
      [2, 3, 3, 1, 1, 2, 2, 1],
      { oversight: "OPS-17 · reviewer sign-off record" },
    ),
    make(
      "Support reply assistant",
      "Service desk",
      "Suggest replies to common support requests for review before an agent sends them.",
      [1, 1, 1, 2, 1, 1, 1, 2],
      {
        channel: "SEC-6 · approved tenant",
        oversight: "QA-21 · release checklist",
      },
    ),
    make(
      "Public copy editor",
      "Communications",
      "Edit public website copy in a restricted workspace. A staff editor validates each draft.",
      [0, 1, 0, 0, 0, 1, 0, 1],
      {
        review: "P-23 · public data screening",
        quality: "QA-09 · benchmark results",
      },
    ),
    make(
      "Application review pilot",
      "Programme office",
      "Assess the proposed use of synthetic examples in a workflow intended to influence eligibility decisions. Check the planned oversight model.",
      [0, 0, 0, 3, 3, 1, 0, 0],
      { review: "GOV-18 · simulated impact review" },
    ),
    blank,
  ];
})();
if (typeof module !== "undefined") module.exports = cases;
