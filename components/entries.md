---
description: List that references and footnotes use
props:
  items:
    description: "citations.all, citations.slide, footnotes.all or footnotes.slide"
  authors:
    description: Every author, or “Zang et al.”. The default is “authors” below “citations”
    values: [all, short]
  slides:
    default: false
    description: Link to the slides that use an entry
    values: ["true", "false"]
  columns:
    default: 1
    description: Number of columns
  class: ""
  style:
    description: CSS for the outer element
---
<div class="se-references {{ props.class }}" style="columns: {{ props.columns }}; {{ props.style }}" role="doc-bibliography">
<!--for item in props.items-->
<div class="se-reference">

<!--if item.number--><span class="se-reference-number">{{ item.number }}</span> <!--ifend--><!--reference item={item} authors={props.authors | default(deck.citations.authors) | default('all')}--><!--if props.slides--><span class="se-reference-slides"><!--for slide in item.slides--> <a href="{{ slide.href }}">{{ slide.number }}</a><!--forend--></span><!--ifend-->

</div>
<!--forend-->
</div>
