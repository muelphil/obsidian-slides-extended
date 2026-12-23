---
description: "Number of a footnote. Written as [^1] or ^[text]"
inline: true
props:
  id:
    description: Name of the footnote
# `number` and `text` are supplied by the engine.
---
<sup class="se-ref" title="{{ text | attribute }}">{{ number }}</sup>
