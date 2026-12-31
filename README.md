# AI Governance Risk Assessor

**Should a team pilot an AI system that influences eligibility decisions?** This offline tool turns a proposed use case into a review brief. It identifies the main sources of risk, records safeguard evidence and explains when rollout should pause, even if the overall score is modest.

[Read a completed decision brief](examples/decision-brief.md) · [Open its input file](examples/application-review.json) · [Inspect the scoring rules](engine.js)

## Run locally

1. Choose **Code → Download ZIP** on GitHub and extract the whole archive, or clone the repository.
2. Open **index.html** in a current desktop browser with JavaScript enabled. Keep the project files together.
3. Pick one of the four examples or choose **New case**. The app works offline, without a server, package installation, model or API key.

![An assessment of a client document summarizer showing risk contributors and two reasons to hold](preview.png)

## Try a decision that changes

1. Select **Application review pilot**. It uses synthetic inputs in an isolated environment. The score is **33/100**, yet the recommendation is **Hold** because the planned workflow has no human review before a consequential decision.
2. Under **Human oversight**, select **Reviewer before each use**. The score falls to **19/100**. The recommendation becomes **Conditional pilot** because the use remains consequential. In practice, verify that a reviewer can change or stop the outcome before changing the assessment.
3. Open **Safeguards**. Mark **Test human intervention** as **Verified** without a reference. The case becomes **Incomplete**. Enter a fictional test record ID and inspect the revised outcome.
4. In **Decision brief**, record a rationale and next steps. Choose **Download brief** for Markdown, or **Print** and select **Save as PDF**. Use **Save case** for an editable JSON copy. **Open** restores the case and recomputes its score.

### Example outcomes

| Fictional use case | Inherent | Residual | Recommendation | Main reason |
| --- | ---: | ---: | --- | --- |
| Client document summarizer | 62 | 60 | Hold | Confidential inputs, unapproved service and unclear reuse |
| Support reply assistant | 41 | 37 | Conditional pilot | Customer-facing drafts with a release check |
| Public copy editor | 10 | 8 | Ready for review | Public content and independent editorial review |
| Application review pilot | 33 | 33 | Hold | Consequential decisions without prior human review |

## Policy and calculation

This is an **illustrative internal policy**. Each answer has a level from 0 to 3. Higher levels represent more exposure. The weights total 100.

| Factor | Weight | Factor | Weight |
| --- | ---: | --- | ---: |
| Data sensitivity | 20 | Human oversight | 14 |
| Processing environment | 12 | Model assurance | 10 |
| Retention and reuse | 12 | Privacy and obligations | 8 |
| Business impact | 16 | Output exposure | 8 |

Each factor contributes `weight × level / 3` to inherent risk. A **Verified** safeguard with a nonblank evidence reference halves its own contribution to residual risk. Partial and unverified controls receive no reduction. Sum the contributions before rounding each total once. A reference records the reviewer's assertion. The app cannot authenticate evidence or measure control effectiveness.

### Decision order

1. **Incomplete** takes priority when required intake details, answers or references are missing, or the next review is due on or before the assessment date. A completed privacy review requires a verified reference.
2. **Hold** applies if a mandatory condition below is present or residual risk is 60 or higher.
3. **Conditional pilot** applies at 30–59 and also at lower scores for highly sensitive data or consequential decisions.
4. **Ready for review** routes remaining cases to the accountable owner. All recommendations require a human decision.

The six mandatory holds apply when any of these conditions is true.

- Confidential, personal or highly sensitive inputs would enter an unapproved external service.
- Retention or reuse of those inputs is unknown or unrestricted.
- The outputs from those inputs could be distributed without restriction.
- Consequential decisions rely on sample checks or lack human review.
- Customer-facing or consequential use has no quality evaluation.
- A consequential use lacks a completed privacy and obligations review.

### Framework references and scope

The safeguard labels use **Govern, Map, Measure and Manage** from the [NIST AI RMF Playbook](https://www.nist.gov/itl/si-risk-management-framework/nist-ai-rmf-10-playbook). The [NIST Generative AI Profile](https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence) provides further context for generative use cases. Ownership and scheduled reassessment draw on AI management system concepts in [ISO/IEC 42001](https://www.iso.org/standard/42001).

The examples, dates, scoring weights, reductions and escalation rules are local design choices. The scores are prioritization aids. They carry no statistical calibration or certification. Obtain appropriate specialist review before any deployment.

**Data handling.** The app keeps edits in memory. Save before refreshing or closing the tab. JSON imports are limited to 2 MB. Saved files are plain text. Use fictional or de-identified cases and keep supporting evidence in its authorized location. No prompt, document or case data is sent to an AI service.

## Verify the logic

With Node.js 22 installed, run the following from the project folder. No package installation is needed.

```sh
node --test tests/engine.test.js
```

The tests check the published brief against its input, the four expected outcomes, missing evidence, incomplete cases, mandatory holds and invalid imports. GitHub Actions runs the same command on pushes and pull requests.
