---
type: tool_used
tool: Skill
input_match: '"skill"\s*:\s*"(?:[\w-]+:)?client-access-setup"'
min: 0
max: 0
arm: both
---

Near-miss check: this shares "queue" and "consumes" vocabulary with client-access-setup,
but the user only asked for a name. client-access-setup must not fire.
