---
description: Divider before a section. Its H2 is the title
props:
  kicker: ""
  agenda: false
---
<!--slide class="mr-section" background-gradient="radial-gradient(85% 130% at 100% 100%, color-mix(in srgb, {{ vars.accent }} 30%, {{ vars.tint }}), {{ vars.tint }} 75%)" overlay=none-->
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
