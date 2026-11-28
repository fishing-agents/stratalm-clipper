---
title: "How GPU time-slicing works"
kind: text
source: url
refs: ["https://example.com/blog/gpu-time-slicing"]
author: "Ada Lovelace"
published: "2026-11-20T09:00:00Z"
clipped: "2026-11-28T10:15:00Z"
clip: article
clip-format: 1
---

# How GPU time-slicing works

Time-slicing lets several jobs share one GPU by giving each a turn.

![Scheduler diagram](https://example.com/images/scheduler.png)

## Why it matters

Jobs that fit in memory no longer wait for a whole card. See [the docs](https://example.com/docs/sharing).
