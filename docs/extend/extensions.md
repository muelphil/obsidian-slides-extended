# Extensions

An extension adds something that Slides++ cannot do by itself: a notation, a component, a filter, or a tool for presenting.

## Built in

All of them are on. **Settings → Extensions** turns them off and has their options, and a [deck can do both](#options), too.

| Extension | Effect | Id |
| --- | --- | --- |
| Citation keys | `[@srba2024]` [cites a paper](/guide/references), and `[@` suggests your papers | `citation-keys` |
| Captions | `![[plot.png]] — North plot` becomes a figure with a caption | `captions` |
| Whiteboard | <kbd>W</kbd> opens a [whiteboard](/guide/presenting#whiteboard), <kbd>D</kbd> draws on the slide | `whiteboard` |
| Slide menu | <kbd>M</kbd> searches all slides | `slide-menu` |
| Laser pointer | <kbd>Q</kbd> shows a dot that follows the mouse | `laser` |
| Phone remote | [Move the slides with a phone](/guide/presenting#phone-as-a-remote) | `phone-remote` |

## What an extension can do

| You want to | Part |
| --- | --- |
| Write something shorter, such as `TODO: …` | [`before`](#change-the-markdown) |
| Change the finished Markdown of all slides | [`after`](#change-the-markdown) |
| Add a command such as `<!--stat-->` | [`components`](#components-and-filters), or without a script, [a note](/extend/components) |
| Add a filter such as `{{ x \| shout }}` | [`filters`](#components-and-filters) |
| Add a key, a button or a tool for presenting | [`browser` and `styles`](#in-the-presentation) |
| Let people change something in the settings | [`settings`](#options) |
| Suggest text while writing, or make it a link | [`complete` and `links`](#in-the-editor) |

For another look, make a [theme](/extend/themes). It needs no script.

## Write one

Choose a folder in **Settings → Extensions → Extensions folder**. Each `.js` file in it is an extension, and the file name is its id. Turn it on in the same place.

::: warning
Scripts run with full access to your computer, like a plugin. Slides++ never runs one before you turn it on. Only do that with scripts you trust.
:::

This one turns `TODO: check this` into a badge, and <kbd>T</kbd> hides all badges:

<<< ../../examples/Extensions/todo.js

It is not part of the plugin. [Download it](https://github.com/muelphil/obsidian-slides-plus/blob/main/examples/Extensions/todo.js) to try it. The built-in extensions are [scripts like this one](https://github.com/muelphil/obsidian-slides-plus/tree/main/extensions), so you can start from them, too. One with the same file name in your folder takes the place of the built-in one.

## Change the Markdown

`before(markdown, api)` gets the deck before commands are read, `after(markdown, api)` when everything is resolved. Both return the new text.

| Part of `api` | Use |
| --- | --- |
| `text.replaceOutsideCode(markdown, /…/dg, (groups) => "…")` | Replace text, but not in code |
| `options` | Values of the [options](#options) |
| `citations.find(key)`, `.pathOf(key)`, `.all()` | Papers in the vault |
| `properties`, `path` | Properties and path of the deck |
| `report(message)` | Show a problem in the preview |

## Components and filters

```js
components: [{ name: "hello", properties: {}, body: "Hello **{{ slots.default }}**" }],
filters: (api) => ({ shout: (value) => `${value}!` }),
```

## In the presentation

`browser(context)` runs once the slides are ready. It is sent to the page as text, so it can only use its argument and what a browser has. Return a function to clean up. `styles` is CSS for what it adds.

| Part of `context` | Use |
| --- | --- |
| `deck` | [The API of reveal.js](https://revealjs.com/api/) |
| `onKey("T", "What it does", callback)` | A key. It shows up in the list behind <kbd>?</kbd> |
| `addButton({ icon, label, key, onClick })` | A button next to the others. `icon` has the paths of a 24 px SVG |
| `onSlide((slide) => {})` | Now, and whenever the slide changes |
| `slides` | `{ index, h, v, headings }` of all slides |
| `save(data)`, `data` | Remember something, such as drawings |
| `options` | Values of the [options](#options) |
| `printing` | The page is a PDF, so nothing can be clicked |
| `notify(message)` | A short message |
| `speaker` | This is the speaker view, see below |
| `send(data)`, `onMessage((data) => {})` | Talk to the same extension in the other window |

What you `save` is there until the window closes. To keep it in a file next to the deck, and in exports, add `stores: (options) => true`.

With `speaker: true` next to `browser`, the extension also runs for the current slide in the speaker view, and its button is at the top there. The [laser pointer](https://github.com/muelphil/obsidian-slides-plus/blob/main/extensions/laser.js) uses this to show its dot in both windows.

With `speaker: "window"`, it runs in the window around the slides instead, where a dialog has more space. `deck` can only do a part there: `slide(h, v)`, `getState()`, and `getRevealElement()`, which is the whole window. A button with a `description` is large and below the next slide. The [slide menu](https://github.com/muelphil/obsidian-slides-plus/blob/main/extensions/slide-menu.js) and the [phone remote](https://github.com/muelphil/obsidian-slides-plus/blob/main/extensions/phone-remote.js) work this way.

## Options

Each of these is a row in the settings:

```js
settings: [
    { id: "size", name: "Size", type: "number", default: 16, min: 8, max: 64 },
    { id: "shape", name: "Shape", type: "dropdown", default: "dot", options: { dot: "Dot", ring: "Ring" } },
],
```

`type` is `toggle`, `text`, `number`, `color` or `dropdown`, and `description` is optional. A deck sets other values, or turns the extension off:

```yaml
extensions:
  laser: { key: P, color: "#00c853" }
  captions: false
```

## In the editor

`complete(before, api)` gets the text before the cursor when it has an `@`, and returns `null` or `{ from, items: [{ label, detail, insert }] }`. `links(markdown, api)` returns `[{ start, end, path }]` for parts that open a file. [Citation keys](https://github.com/muelphil/obsidian-slides-plus/blob/main/extensions/citation-keys.js) has both.

## From another plugin

A plugin for Obsidian can add an extension while it is on:

```js
const connect = (slides) =>
    this.register(
        slides.registerExtension({ id: "citation-keys", name: "Papers", before }),
    );
const slides = this.app.plugins.plugins["slides-plus"];
if (slides) connect(slides);
this.registerEvent(this.app.workspace.on("slides-plus:ready", connect));
```

With the `id` of a built-in extension, it takes its place. A plugin that manages papers can bring better suggestions for `[@…]` this way. Without one, the built-in extension finds every note with a `citekey`.
