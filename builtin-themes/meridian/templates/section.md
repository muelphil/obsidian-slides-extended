---
description: Divider before a section. Its H2 is the title
props:
  kicker: ""
  agenda: false
---
<!--slide class="mr-section" bg="{{ vars.tint }}" overlay=none-->
<!--globe at={headings.h2.items.length > 1 ? (headings.h2.current.index - 1) / (headings.h2.items.length - 1) : 0.8}-->
<div class="mr-section-text">
<div class="mr-kicker">{{ props.kicker | default(headings.h2.current.index ~ ' / ' ~ headings.h2.items.length) }}</div>

{{ slots.content }}

<!--if props.agenda-->
<ul class="mr-agenda">
<!--for item in headings.h2.current.children | unique('title')-->
<li><a href="{{ item.href }}">{{ item.title }}</a></li>
<!--forend-->
</ul>
<!--ifend-->
</div>
