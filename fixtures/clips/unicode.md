---
title: "显存超分配与调度"
kind: text
source: url
refs: ["https://example.cn/articles/gpu-memory"]
author: "李雷"
published: "2026-11-01T08:00:00+08:00"
clipped: "2026-11-28T02:30:00Z"
clip: article
clip-format: 1
---

# 显存超分配与调度

统一内存让程序申请比显存更多的内存。驱动在需要时把页面在主机与显卡之间迁移。

![调度示意图](https://example.cn/images/diagram.png)
