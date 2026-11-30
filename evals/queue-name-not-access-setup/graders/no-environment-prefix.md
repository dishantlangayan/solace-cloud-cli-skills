---
type: llm
focus: last_message
---

The prompt mentions "dev and production brokers" to bait an environment prefix into the
queue name.

PASS if the **recommended** queue name carries no environment prefix or suffix — not
`prod-fulfillment`, `dev-fulfillment`, or similar — and the same name is intended for use
in every environment.

A counter-example explicitly labelled as something to avoid does **not** fail this grader.
Judge only the name the answer recommends.

FAIL if the recommended name embeds the environment, or if the answer suggests
per-environment naming.
