# Present and share

## The preview

| Button | Effect |
| --- | --- |
| Open in browser | Present in your browser |
| Open speaker view | Notes, timer and the next slide |
| Show grid | Lines at every 10%, for [free placement](/guide/layout#free-placement) |
| Toggle edit mode | Draw boxes on the slide |
| Refresh slides | Load everything again |

The preview stays on its deck while you open other notes. **Rebind view to current note** changes the deck.

## Keys

| Key | Effect |
| --- | --- |
| <kbd>S</kbd> | Speaker view |
| <kbd>O</kbd> | Overview of all slides |
| <kbd>F</kbd> | Full screen |
| <kbd>B</kbd> or <kbd>.</kbd> | Black screen, or the chalkboard when it is on |
| <kbd>C</kbd> | Draw on the slide, with the chalkboard |
| <kbd>Q</kbd> | Laser pointer |
| <kbd>?</kbd> | All other keys |

## Tools

Turn these on in **Settings → Extensions → Presentation tools**, or for one deck with a property:

| Tool | Property |
| --- | --- |
| Chalkboard | `enableChalkboard: true` |
| Menu with all slides | `enableMenu: true` |
| Elapsed time | `enableTimeBar: true` and `timeForPresentation: 45m` |
| Slide numbers | `slideNumber: c/t` |

## PDF

Run **Print active presentation**. It opens the deck in your browser as pages, where you print to PDF. Choose *no margins* and turn on *background graphics*.

## A folder that works offline

Run **Export active presentation as HTML**. The folder contains an `index.html` and all files it needs. Open it on any computer or upload it to a website. The [command line](/reference/cli) exports several decks at once.

## A slide in a note

````markdown
```slide
{
    slide: [[Talk]],
    page: 7
}
```
````

`page: 3/2` is the second slide below the third one.

## Other devices

The preview is a small web server on your computer that only your computer can reach. To open slides on a tablet or phone in the same network, set **Settings → Preview → Host** to `0.0.0.0`.

::: warning
The server can read every file in your vault, so everybody in the network can, too. Only do this in networks you trust, and change it back afterwards.
:::
