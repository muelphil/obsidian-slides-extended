---
description: Bar with all headings of a level and the active one
props:
  level:
    default: 2
    values:
      - "1"
      - "2"
      - "3"
---
<nav class="se-sections">
<!--for item in headings["h" ~ props.level].items-->
<a class="se-section{{ item.active ? ' active' : item.past ? ' past' : '' }}" href="{{ item.href }}">{{ item.title }}</a>
<!--forend-->
</nav>
