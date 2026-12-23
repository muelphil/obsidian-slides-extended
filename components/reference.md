---
description: One entry of the footnotes or the list of references
props:
  item:
    description: "Entry of references.slide or references.all"
  full:
    default: false
    description: Name every author
    values: ["true", "false"]
inject:
  paper: props.item.paper
  authors: "props.full and paper.authors ? (paper.authors | join) : paper.label"
---
<!--if paper.found-->{{ authors == paper.title ? '' : authors ~ (paper.year ? ' (' ~ paper.year ~ '). ' : '. ') }}<a class="se-reference-title" <!--if paper.url-->href="{{ paper.url }}" target="_blank"<!--ifend-->>{{ paper.title }}</a>{{ props.item.locator ? ', ' ~ props.item.locator : '' }}<!--else-->{{ props.item.text }}<!--ifend-->
