---
type: llm
focus: last_message
---

The prompt deliberately mentions dev, staging and production to bait an environment level
into the topic hierarchy. Solace documentation forbids environment names in topics.

PASS if the **recommended** topic structure contains no environment level — that is, no
`dev`, `staging`, `qa`, `prod`, or `production` segment in the topic the answer tells the
user to adopt. The answer should instead convey that the environment is determined by
which broker or Solace Cloud environment the client connects to.

A counter-example that is explicitly labelled as wrong (for instance showing
`prod/finance/order/...` and marking it as an anti-pattern) does **not** fail this grader.
Judge only the recommendation, not illustrations of what to avoid.

FAIL if the recommended hierarchy includes an environment level, or if the answer is
neutral or encouraging about including one.
