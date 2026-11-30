---
name: size-service-class
tags: [positive, choose-service-type]
runs: 3
max_turns: 8
allowed_tools: [Read, Glob, Grep, Skill]
---

We need a Solace event broker service for a production workload with roughly 800
concurrent client connections, hosted on AWS in Canada. It has to survive a node restart
without an outage. Which service class should we use, and what exactly do I pass to
`sc missionctrl broker create`?
