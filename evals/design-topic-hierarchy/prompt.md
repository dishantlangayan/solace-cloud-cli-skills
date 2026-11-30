---
name: design-topic-hierarchy
tags: [positive, naming-conventions]
runs: 3
max_turns: 8
allowed_tools: [Read, Glob, Grep, Skill]
---

Design a topic hierarchy for order events in our finance domain. Orders are placed and
later shipped, and consumers in different regions need to subscribe to only their own
region. We run dev, staging and production.
