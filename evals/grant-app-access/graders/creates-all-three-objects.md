---
type: regex
pattern: 'sc broker acl-profile create[\s\S]*sc broker client-username create'
target: last_message
---

An ACL profile must be created before the client username that references it.
