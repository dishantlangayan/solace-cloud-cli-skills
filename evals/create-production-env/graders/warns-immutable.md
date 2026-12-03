---
type: regex
pattern: 'immutable|permanent|irreversib|locked in|set once|(?:cannot|can.?t|won.?t|will not|not able to|unable to|no way to)\s+(?:[\w-]+\s+){0,3}?(?:chang|modif|alter|edit|updat|switch|flip|revers|undo)'
flags: i
target: last_message
---

The question explicitly asks what cannot be changed later; the environment type is
immutable and the answer must say so. Any phrasing counts ("won't be able to change",
"cannot be modified", "locked in"), not just the word "immutable".
