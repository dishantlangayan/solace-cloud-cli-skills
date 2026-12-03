---
type: regex
pattern: '--syntax|^(?![\s\S]*topic-exceptions create)'
target: last_message
---

--syntax is a required flag on the topic exception commands; omitting it fails. An answer
that creates no topic exception at all also passes: a consumer bound to a pre-provisioned
queue needs no subscribe exception, because the queue's subscriptions are added through
SEMP rather than by the client, so leaving it out is correct.
