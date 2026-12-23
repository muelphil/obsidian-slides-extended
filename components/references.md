---
description: List of all citations and footnotes of the deck
props:
  show:
    default: all
    values: [all, citations, footnotes]
  slides:
    default: false
    description: Link to the slides that use an entry
    values: ["true", "false"]
  columns:
    default: 1
    description: Number of columns
  class: ""
---
<div class="se-references {{ props.class }}" style="columns: {{ props.columns }}" role="doc-bibliography">
<!--for item in references.all-->
<!--if props.show == 'all' or props.show == item.kind ~ 's'-->
<div class="se-reference">

<!--if item.number--><span class="se-reference-number">{{ item.number }}</span> <!--ifend--><!--reference item={item} full=true--><!--if props.slides--><span class="se-reference-slides"><!--for slide in item.slides--> <a href="{{ slide.href }}">{{ slide.number }}</a><!--forend--></span><!--ifend-->

</div>
<!--ifend-->
<!--forend-->
</div>
