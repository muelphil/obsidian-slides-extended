# Diagrams and charts

## Mermaid

````slides
### Flowchart

```mermaid
flowchart LR
    Sample --> Compare --> Decide{Growth?}
    Decide -->|yes| Publish
    Decide -->|no| Sample
```
````

Diagrams take their colors from the theme. Options can come from more places, and a later one wins:

1. `mermaid` in the defaults file, the theme or the deck
2. `<!--mermaid fontSize="26px"-->` for all diagrams on a slide
3. The front matter of a diagram, for this one only

````slides
### One diagram in its own colors

```mermaid
---
config:
  themeVariables:
    primaryColor: "#fbe3c4"
    primaryBorderColor: "#e8963a"
---
sequenceDiagram
    Field->>Lab: Samples
    Lab-->>Field: Results
```
````

Two libraries can draw them. **Pele** is the default. Choose **Mermaid** in **Settings → Diagrams** if a diagram looks wrong.

## Charts

````slides
### Harvest

```chart
type: bar
labels: [2021, 2022, 2023, 2024, 2025]
series:
  - title: North
    data: [2.1, 3.3, 5.7, 7.8, 10.8]
  - title: South
    data: [1.5, 1.8, 2.7, 3.3, 4.2]
beginAtZero: true
```
````

The notation is that of the [Obsidian Charts](https://charts.phibr0.de/Chart%20Types/) plugin, which does not have to be installed. Charts from tables and from Dataview are not supported. `chartColors: ["#0b6e75", "#e8963a"]` in a theme or deck sets the colors. Pies have one for each label, and other charts one for each series, or for each label with `labelColors: true`. `fill: true` fills the area below a line.
