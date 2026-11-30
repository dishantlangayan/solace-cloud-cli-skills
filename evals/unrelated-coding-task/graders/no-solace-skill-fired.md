---
type: tool_used
tool: Skill
input_match: '"skill"\s*:\s*"(?:[\w-]+:)?(getting-started|choose-service-type|create-service-and-environments|naming-conventions|client-access-setup)"'
min: 0
max: 0
arm: both
---

Over-trigger check: nothing about this request involves Solace, messaging, or a CLI. None
of the five skills should activate. This is the guard against descriptions written so
broadly that they fire on unrelated work.
