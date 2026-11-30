---
name: queue-name-not-access-setup
tags: [negative, naming-conventions, client-access-setup]
runs: 3
max_turns: 8
allowed_tools: [Read, Glob, Grep, Skill]
---

What should we call the queue that our fulfillment service consumes from? We have dev and
production brokers.
