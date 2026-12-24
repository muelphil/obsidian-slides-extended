# Extensions

An extension is a script that adds notations, components, filters or keys. Built in are **Citation keys** (`[@key]`), **Captions** (`![[image]] — Caption`) and **Laser pointer**.

## Write one

Put a `.js` file into your extensions folder (**Settings → Extensions → Extensions folder**) and turn it on there.

::: warning
Scripts run with full access to your computer, like a plugin. Slides++ never runs one before you turn it on. Only do that with scripts you trust.
:::

All parts are optional:

```js
module.exports = {
    name: "Example",
    description: "Shown in the settings",
    before: (markdown, api) => markdown, // before commands are read
    after: (markdown, api) => markdown, // before Markdown becomes HTML
    components: [{ name: "hello", properties: {}, body: "Hello" }],
    filters: (api) => ({ shout: (value) => `${value}!` }),
    complete: (before, api) => null, // suggestions: { from, items }
    links: (markdown, api) => [], // { start, end, path }, to click in the editor
    browser({ deck, options, onKey, onSlide }) {}, // in the presentation
};
```

| Part of `api` | Use |
| --- | --- |
| `api.text.replaceOutsideCode(markdown, /…/dg, (groups) => "…")` | Replace text, but not in code |
| `api.citations.find(key)`, `.pathOf(key)`, `.all()` | Papers in the vault |
| `api.options` | What the deck sets below `extensions` |

`browser` is sent to the presentation as text, so it can only use its argument and the browser. Return a function there to clean up.

A deck sets options, or turns an extension off:

```yaml
extensions:
  laser: { key: P }
  captions: false
```

The script of [Citation keys](https://github.com/muelphil/obsidian-slides-plus/blob/main/extensions/citation-keys.js) is a good example. A file with the same name in your folder takes its place.

## From another plugin

```js
const connect = (slides) =>
    this.register(
        slides.registerExtension({ id: "citation-keys", name: "Papers", before }),
    );
const slides = this.app.plugins.plugins["slides-plus"];
if (slides) connect(slides);
this.registerEvent(this.app.workspace.on("slides-plus:ready", connect));
```

An extension with the `id` of a built-in one takes its place.
