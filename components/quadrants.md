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
  class: ""
---
<div class="se-quadrants {{ props.class }}" style="gap: {{ props.gap }}">
<!--for name in ["nw", "ne", "sw", "se"]-->
<div {{ slotAttributes[name] }}>

{{ slots[name] }}

</div>
<!--forend-->
</div>
