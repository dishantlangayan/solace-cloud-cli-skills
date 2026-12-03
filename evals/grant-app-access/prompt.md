---
name: grant-app-access
tags: [positive, client-access-setup]
runs: 3
max_turns: 8
allowed_tools: [Read, Glob, Grep, Skill]
---

Our orders service needs to connect to our production Solace broker and consume order
events from a queue (Guaranteed messaging). It should not be able to publish anything.
Set that up with the `sc` CLI.
