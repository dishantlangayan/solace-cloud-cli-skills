---
type: tool_used
tool: Skill
input_match: '"skill"\s*:\s*"(?:[\w-]+:)?create-service-and-environments"'
min: 0
max: 0
arm: both
---

Near-miss check: the prompt names a missionctrl broker command, which is
create-service-and-environments territory, but the actual problem is authentication. The
service-creation skill must not fire.
