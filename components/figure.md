---
description: Image or diagram with a caption
slots:
  - default
  - caption
props:
  caption: ""
  class: ""
  style:
    description: CSS for the outer element
---
<figure class="se-figure {{ props.class }}" style="{{ props.style }}">

{{ slots.default }}

<figcaption>

{{ slots.caption | default(props.caption) }}

</figcaption>
</figure>
