---
description: Globe of the theme. One of its lines stands out
props:
  at:
    default: 0.75
    description: Which line stands out, from 0 (left) to 1 (right)
inject:
  line: "(props.at * 10) | round"
---
<svg class="mr-globe" viewBox="-302 -302 604 604" aria-hidden="true">
<circle r="300"/>
<path d="M-260 -150H260M-300 0H300M-260 150H260"/>
<!--for rx in [290, 260, 212, 150, 78, 0, 78, 150, 212, 260, 290]-->
<!--if loop.index != line + 1-->
<path d="M0 -300A{{ rx }} 300 0 0 {{ loop.index < 7 ? 0 : 1 }} 0 300"/>
<!--ifend-->
<!--forend-->
<!--for rx in [290, 260, 212, 150, 78, 0, 78, 150, 212, 260, 290]-->
<!--if loop.index == line + 1-->
<path class="mr-globe-line" d="M0 -300A{{ rx }} 300 0 0 {{ loop.index < 7 ? 0 : 1 }} 0 300"/>
<!--ifend-->
<!--forend-->
</svg>
