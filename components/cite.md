---
description: Citation of a paper note
aliases: citation
positional: source
inline: true
props:
  source:
    description: Link to a note, or its key
  locator:
    description: Page or section
  style:
    description: Only here, instead of the deck's own style
    values: [text, footnote, both]
# `paper`, `number` and `style` are supplied by the engine.
---
<a class="se-cite{{ paper.found ? '' : ' se-cite-missing' }}" <!--if paper.url-->href="{{ paper.url }}" target="_blank" <!--ifend-->title="{{ paper.title | attribute }}"><!--if style != 'footnote'-->{{ paper.label }}{{ paper.year ? ' (' ~ paper.year ~ ')' : '' }}{{ props.locator ? ', ' ~ props.locator : '' }}<!--ifend--><!--if number--><sup class="se-ref">{{ number }}</sup><!--ifend--></a>
