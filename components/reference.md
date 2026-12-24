---
description: One footnote or cited paper
props:
  item:
    description: "Entry of citations.all or footnotes.slide"
  authors:
    default: short
    description: Every author, or “Zang et al.”
    values: [all, short]
inject:
  paper: props.item.paper
  authors: "props.authors == 'all' and paper.authors ? (paper.authors | join) : paper.label"
---
<!--if paper.found-->{{ authors == paper.title ? '' : authors ~ (paper.year ? ' (' ~ paper.year ~ '). ' : '. ') }}<a class="se-reference-title" <!--if paper.url-->href="{{ paper.url }}" target="_blank"<!--ifend-->>{{ paper.title }}</a>{{ props.item.locator ? ', ' ~ props.item.locator : '' }}<!--else-->{{ props.item.text }}<!--ifend-->
