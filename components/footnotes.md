---
description: Footnotes of this slide, or of the whole deck
props:
  all:
    default: false
    description: List the footnotes of every slide
    values: ["true", "false"]
  style:
    description: CSS for the outer element
---
<!--if props.all-->
<!--entries items={footnotes.all} slides=true style={props.style}-->
<!--elseif footnotes.footer-->
<div class="se-footnotes" style="{{ props.style }}" role="doc-endnotes">
<!--for item in footnotes.footer-->
<div class="se-footnote">

<sup>{{ item.number }}</sup> <!--reference item={item}-->

</div>
<!--forend-->
</div>
<!--ifend-->
