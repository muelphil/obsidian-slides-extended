# Publish on GitHub

Put a deck and its images into a repository, and GitHub builds a website from them with every push. The repository needs no plugin, no theme and nothing to install:

```
my-talk/
├── .github/workflows/slides.yml
├── images/plot.png
└── Slides.md
```

## Set it up

1. Create `.github/workflows/slides.yml`. This is all of it:

    ```yaml
    name: Slides
    on:
      push:
        branches: [main]
      workflow_dispatch:
    permissions:
      contents: read
      pages: write
      id-token: write
    jobs:
      slides:
        uses: muelphil/obsidian-slides-plus/.github/workflows/publish.yml@main
        with:
          decks: Slides.md
    ```

2. On GitHub, open **Settings → Pages** of the repository and choose **GitHub Actions** as **Source**.
3. Push. After a few minutes, the slides are at `https://<your name>.github.io/<repository>/`. The run in the **Actions** tab shows the link, and lists problems in the deck.

A website of a private repository needs a paid plan of GitHub. In most plans, everybody can open the website, even when the repository is private.

## Use a theme from GitHub

Write the address of the theme's folder, as you see it in the browser:

```yaml
---
theme: https://github.com/someone/slide-themes/tree/main/ink
---
```

`main` can be a tag or a commit, too, so that your slides stay as they are. If the repository itself is the theme, leave out everything after its name. A theme that is in `Themes` of your own repository only needs its name.

In Obsidian, [install the theme](/extend/themes#install-a-theme) as usual. The deck finds it by its address there.

::: details The theme is in a private repository
1. Create a [fine-grained token](https://github.com/settings/personal-access-tokens/new) that can only read the **Contents** of that repository.
2. Save it in **Settings → Secrets and variables → Actions** of your slides, as `THEME_TOKEN`.
3. Add this to the end of `slides.yml`, below `with` and as far to the right:

    ```yaml
        secrets:
          theme-token: ${{ secrets.THEME_TOKEN }}
    ```

The website contains the theme's logos and styles. Check that you may publish them.
:::

## Options

These go below `with`:

| Option | Meaning | Default |
| --- | --- | --- |
| `decks` | Markdown files. `*` stands for any name, and with `decks: \|` you can write one in each line | `*.md`, without the readme |
| `config` | JSON file with settings | `slides.json` |
| `themes` | Folder with themes | `Themes` |
| `version` | Branch, tag or commit of Slides++ | `main` |

One deck is the start page itself. With several, the start page is a list. To make your own, call one of them `index.md`.

You only need `slides.json` for settings that a deck cannot have. It has the format of `data.json` in the plugin's folder, for example:

```json
{ "theme": "meridian-dark", "citationStyle": "number" }
```

## Without GitHub

The [command line](/reference/cli) does the same on your computer, for any other website:

```powershell
node cli.js install Slides.md
node cli.js build --site --out site Slides.md
```
