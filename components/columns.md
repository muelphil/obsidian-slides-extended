---
description: Two or three columns
slots:
  - left
  - middle
  - right
props:
  widths:
    description: Column widths, e.g. 2fr 1fr
  gap:
    default: 1em
    description: Space between the columns
  align:
    default: start
    description: Vertical position
    values:
      - start
      - center
      - end
      - stretch
  class: ""
  style:
    description: CSS for the outer element
---
<div class="se-columns {{ props.class }}" style="grid-template-columns: {{ props.widths | default(slots.middle ? '1fr 1fr 1fr' : '1fr 1fr') }}; gap: {{ props.gap }}; align-items: {{ props.align }}; {{ props.style }}">
<div {{ slotAttributes.left }}>

{{ slots.left | default(slots.default) }}

</div>
<!--if slots.middle-->
<div {{ slotAttributes.middle }}>

{{ slots.middle }}

</div>
<!--ifend-->
<div {{ slotAttributes.right }}>

{{ slots.right }}

</div>
</div>
