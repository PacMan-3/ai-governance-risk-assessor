"use strict";
const { $, html: h, icon, btn, options, download, modal, toast, init } = ui;
let state = structuredClone(cases[0]),
  example = 0,
  step = 0,
  dirty = false;
const tabs = ["Use case", "Safeguards", "Decision brief"];
const field = (k, label, max, area = false) =>
  `<label>${label}${area ? `<textarea maxlength="${max}" data-field="${k}">${h(state[k])}</textarea>` : `<input data-field="${k}" maxlength="${max}" value="${h(state[k])}" type="${k === "date" || k === "next" ? "date" : "text"}">`}</label>`;
function tone(d) {
  return {
    Hold: "red",
    "Conditional pilot": "amber",
    "Ready for review": "green",
    Incomplete: "tint",
  }[d];
}
function render() {
  const m = Assess.calculate(state);
  $("app").innerHTML =
    `<header class="appbar"><div class="wrap row"><div class="brand"><img src="mark.svg" alt=""><div>AI Risk Assessor<small>Governance review</small></div></div>
 <div class="actions"><span class="local">Offline</span>${btn("import", "Open", "upload") + btn("save", "Save case", "download")}</div></div></header>
 <main class="wrap"><div class="title row"><div><h1>AI use case assessment</h1><p>Profile the use, verify safeguards and document a decision.</p></div>
 <div class="line selector"><select id="examples" aria-label="Choose a sample case">${options([...cases.slice(0, -1).map((c, i) => [i, c.name]), [4, "Blank assessment"], ...(example === 5 || dirty ? [[5, dirty ? "Edited assessment" : "Imported case"]] : [])], dirty ? 5 : example)}</select>${btn("new", "New case", "", "primary")}</div></div>
 <div class="split"><section class="panel form"><nav aria-label="Review steps">${tabs.map((s, i) => `<button data-action="step" data-n="${i}" aria-current="${i === step ? "step" : "false"}"><span>${i + 1}</span>${s}</button>`).join("")}</nav>
 <div id="fields">${step === 0 ? contextForm() : step === 1 ? safeguards() : summary(m)}</div>
 <div class="row lower">${step === 0 ? btn("method", "Scoring method", "info", "textbtn") : btn("prev", "Back", "back")}
 ${step === 2 ? btn("export", "Download brief", "download", "primary") : `<button class="primary" data-action="next">${step === 0 ? "Review safeguards" : "View decision brief"}${icon("arrow")}</button>`}</div>
 </section><aside id="result"></aside></div>
 <footer class="row"><span>Session only · Use Save case before closing. No data is sent to an AI provider.</span>${btn("method", "Method & references", "info", "textbtn")}</footer></main>`;
  $("examples").onchange = (e) => {
    const i = +e.target.value;
    if (i !== 5) replace(cases[i], i);
    e.target.value = dirty ? "5" : String(example);
  };
  $("fields").oninput = update;
  output();
}
function contextForm() {
  return `<div class="row"><h2>Request details</h2><span class="tag tint">Intake</span></div>
 <div class="two">${field("name", "Use case name", 90)}${field("owner", "Accountable team", 80)}</div>
 ${field("purpose", "Purpose and intended users", 500, true)}
 <div class="two">${field("date", "Assessment date", 10)}${field("next", "Next review", 10)}</div>
 <div class="sectiontitle row"><h2>Risk factors</h2><small>8 dimensions</small></div>
 <div class="two factors">${Assess.factors.map((f) => `<label>${f.label}<small>${f.question}</small><select aria-label="${f.label}" data-answer="${f.id}">${options([["", "Select a response"], ...f.choices.map((s, i) => [i, s])], state.answers[f.id] ?? "")}</select></label>`).join("")}</div>`;
}
function safeguards() {
  return `<h2>Safeguard evidence</h2><p>Only a verified safeguard with an evidence reference reduces its factor score. Keep supporting files outside this tool.</p>
 ${Assess.factors
   .map(
     (
       f,
       i,
     ) => `<section class="control"><div class="row"><h3>${i + 1}. ${f.control}</h3><span class="tag">${f.fn}</span></div><p>${f.task}</p>
 <div class="two"><label>Status<select aria-label="${f.control} status" data-status="${f.id}">${options(["Unverified", "Partial", "Verified"], state.controls[f.id].status)}</select></label>
 <label>Evidence reference<input aria-label="${f.control} evidence" data-evidence="${f.id}" maxlength="180" placeholder="Document ID or test record" value="${h(state.controls[f.id].evidence)}"></label></div></section>`,
   )
   .join("")}`;
}
function numbers(m) {
  return `<div class="scroll"><table><thead><tr><th>Factor</th><th>Initial</th><th>Residual</th><th>Evidence</th></tr></thead><tbody>${m.rows.map((r) => `<tr><td>${r.label}<small>${h(r.answer)}</small></td><td>${r.before?.toFixed(1) ?? "—"}</td><td>${r.after?.toFixed(1) ?? "—"}</td><td>${h(r.verified ? r.evidence : r.status === "Verified" ? "Missing reference" : r.status)}</td></tr>`).join("")}</tbody></table></div>`;
}
function tasks(m) {
  return m.actions.length
    ? m.actions
        .map(
          (r) =>
            `<section class="task"><b>${r.control}</b><small>${r.owner} · ${r.fn}</small><p>${r.task}</p></section>`,
        )
        .join("")
    : "<p>Review the conditions again whenever the use case or data changes.</p>";
}
function reasons(m) {
  return m.reasons.length
    ? `<ol>${m.reasons.map((s) => `<li>${h(s)}</li>`).join("")}</ol>`
    : "<p>No mandatory holds triggered. Apply the score thresholds and manual review policy.</p>";
}
function summary(m) {
  return `<div class="row"><h2>${h(state.name || "Untitled assessment")}</h2>${btn("print", "Print", "print")}</div>
 <p>${h(state.owner)} · Review by ${h(state.next)}</p><p>${h(state.purpose)}</p>
 <div class="notice"><h3>${m.decision}</h3><p>${m.guidance}</p>${reasons(m)}</div>
 <h2>Scoring record</h2>${numbers(m)}<small>Totals use unrounded contributions.</small>
 <h2>Recommended actions</h2>${tasks(m)}${field("notes", "Reviewer rationale and next steps", 800, true)}`;
}
function update(e) {
  const t = e.target,
    { field, answer, status, evidence } = t.dataset;
  if (field) {
    if (t.type === "date" && !Assess.validDate(t.value)) {
      t.value = state[field];
      return;
    }
    state[field] = t.value;
  } else if (answer) state.answers[answer] = t.value === "" ? null : +t.value;
  else if (status) state.controls[status].status = t.value;
  else if (evidence) state.controls[evidence].evidence = t.value;
  else return;
  if (!dirty) {
    dirty = true;
    if (!$("examples").querySelector('option[value="5"]'))
      $("examples").add(new Option("Edited assessment", "5"));
    $("examples").value = "5";
  }
  output();
}
function output() {
  const m = Assess.calculate(state);
  const top = m.rows
    .filter((r) => r.after > 0)
    .sort((a, b) => b.after - a.after)
    .slice(0, 4);
  const verified = m.rows.filter((r) => r.verified).length;
  $("result").innerHTML =
    `<section class="panel score"><div class="row"><h2>Residual risk</h2><button data-action="method" aria-label="Scoring details" class="textbtn">${icon("info")}</button></div>
 <div class="gauge"><svg viewBox="0 0 160 160" role="img" aria-label="Residual risk ${m.residual ?? "pending"} out of 100"><circle cx="80" cy="80" r="68" fill="none" stroke="#eeebf3" stroke-width="13"/><circle cx="80" cy="80" r="68" pathLength="100" transform="rotate(-90 80 80)" stroke-dasharray="${m.residual ?? 0} 100" fill="none" stroke="#7754ba" stroke-width="13" stroke-linecap="${m.residual ? "round" : "butt"}"/></svg>
 <div aria-live="polite"><strong>${m.residual ?? "—"}</strong><small>out of 100</small></div></div>
 <div class="verdict"><span class="tag ${tone(m.decision)}">${icon(m.decision === "Hold" ? "warn" : "shield", 16)}${m.decision}</span><p>${m.guidance}</p></div>
 <div class="pair"><div><small>Inherent risk</small><b>${m.inherent ?? "—"} / 100</b></div><div><small>Verified controls</small><b>${verified} / 8</b></div></div>
 <h3>Top contributors</h3>
 ${top.map((r) => `<div class="bar"><div class="row"><span>${r.label}</span><b>${r.after.toFixed(1)}</b></div><progress max="20" value="${r.after}" aria-label="${r.label}"></progress></div>`).join("") || (m.residual === 0 ? "<p>No points from the selected responses.</p>" : "<p>Complete the intake to see risk contributions.</p>")}
 </section><section class="panel checks"><div class="row"><h3>Review conditions</h3><span class="tag ${m.reasons.length ? "amber" : "green"}">${m.reasons.length}</span></div>${reasons(m)}</section>
 <p class="disclaimer">Decision support only. A designated reviewer makes the final decision.</p>`;
}
function print() {
  const m = Assess.calculate(state);
  $("print").innerHTML =
    `<h1>${h(state.name || "Draft assessment")}</h1><p>${h(state.owner)} · ${h(state.date)} · Review by ${h(state.next)}</p><p>${h(state.purpose)}</p>
 <h2>${m.decision} · Residual ${m.residual ?? "pending"} / 100 · Inherent ${m.inherent ?? "pending"} / 100</h2>
 <p>${m.guidance}</p>${reasons(m)}${numbers(m)}<h2>Action plan</h2>${tasks(m)}
 <h2>Reviewer notes</h2><p>${h(state.notes || "No notes recorded.")}</p><p>Illustrative policy v1. This report does not grant approval or certify compliance.</p>`;
}
function method() {
  modal(
    "Scoring method",
    `<p>This illustrative intake policy uses eight weighted levels. Each response runs from 0 (lowest) to 3 (highest). Multiply the weight by the level and divide by three.</p>
 <ul>${Assess.factors.map((f) => `<li>${f.label} · ${f.weight} points</li>`).join("")}</ul>
 <p>Each verified safeguard with evidence halves its own contribution. Partial controls earn no credit. Sum unrounded values and round once. Scores at 60 or above mean hold. Scores from 30 to 59 suggest a conditional pilot. Lower scores go to a reviewer.</p>
 <p>Mandatory holds override the score. Highly sensitive data or consequential decisions require at least a conditional pilot review. Incomplete cases cannot advance. See README.md for all six holds.</p>
 <p>The four safeguard labels follow the <a href="https://www.nist.gov/itl/si-risk-management-framework/nist-ai-rmf-10-playbook" target="_blank" rel="noreferrer">NIST AI RMF Playbook</a>. Ownership and review dates draw on the management approach in <a href="https://www.iso.org/standard/42001" target="_blank" rel="noreferrer">ISO/IEC 42001</a>. All weights and rules are local examples.</p>`,
  );
}
let staged;
function replace(c, i) {
  staged = { c: structuredClone(Assess.validate(c)), i };
  if (dirty)
    modal(
      "Replace this assessment?",
      `<p>Save a case file first if you want to keep your edits. Replacing the case clears these edits from the browser.</p><div class="actions">${btn("replace", "Replace", "check", "primary") + btn("close", "Cancel")}</div>`,
    );
  else apply();
}
function apply() {
  state = staged.c;
  example = staged.i;
  dirty = false;
  staged = null;
  $("dialog").close();
  move(0);
}
function move(i) {
  step = i;
  render();
  window.scrollTo(0, 0);
}
init(
  {
    new: () => replace(cases[4], 4),
    replace: apply,
    method,
    step: (b) => move(+b.dataset.n),
    prev: () => move(step - 1),
    next: () => move(step + 1),
    save: () => download("ai-review.json", JSON.stringify(state, null, 2)),
    export: () =>
      download("ai-decision-brief.md", Assess.markdown(state), "text/markdown"),
  },
  (text) => replace(JSON.parse(text), 5),
);
window.addEventListener("beforeprint", print);
render();
