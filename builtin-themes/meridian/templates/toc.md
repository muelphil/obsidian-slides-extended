---
description: Table of contents. depth=3 adds the slides of each section
props:
  depth: 2
  title: Contents
---
<!--slide class="mr-default mr-toc-slide"-->
<div class="mr-content">

<div class="mr-h3" role="heading" aria-level="2">{{ props.title }}</div>

<!--toc depth={props.depth}-->

{{ slots.content }}

</div>
