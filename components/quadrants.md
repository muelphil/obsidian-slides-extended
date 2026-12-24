---
description: Two rows of two boxes
slots:
  - nw
  - ne
  - sw
  - se
props:
  gap:
    default: 1em
    description: Space between the boxes
  class: ""
  style:
    description: CSS for the outer element
---
<div class="se-quadrants {{ props.class }}" style="gap: {{ props.gap }}; {{ props.style }}">
<!--for name in ["nw", "ne", "sw", "se"]-->
<div {{ slotAttributes[name] }}>

{{ slots[name] }}

</div>
<!--forend-->
</div>
