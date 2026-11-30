---
name: create-production-env
tags: [positive, create-service-and-environments]
runs: 3
max_turns: 8
allowed_tools: [Read, Glob, Grep, Skill]
---

Using the `sc` CLI, set up a new production environment in our Solace Cloud account and
then create an event broker service inside it. What commands should I run, and is there
anything I won't be able to change later?
