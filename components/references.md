---
description: List of all papers that the deck cites
props:
  authors:
    description: Every author, or “Zang et al.”. The default is “authors” below “citations”
    values: [all, short]
  slides:
    default: false
    description: Link to the slides that cite a paper
    values: ["true", "false"]
  columns:
    default: 1
    description: Number of columns
  class: ""
  style:
    description: CSS for the outer element
---
<!--entries items={citations.all} authors={props.authors} slides={props.slides} columns={props.columns} class={props.class} style={props.style}-->
