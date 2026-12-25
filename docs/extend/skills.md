# Skills for AI agents

A skill is a folder with a Markdown file that tells an AI agent how to do a task. Two come with Slides++:

| Skill | Ask for | What happens |
| --- | --- | --- |
| [create-slides](https://github.com/muelphil/obsidian-slides-plus/tree/main/skills/create-slides) | “Make slides from my notes on …” | The agent writes a deck, checks it on the command line and looks at every slide |
| [pptx-to-theme](https://github.com/muelphil/obsidian-slides-plus/tree/main/skills/pptx-to-theme) | “Make a theme from this template.pptx” | It reads colors, fonts, layouts and images from the file, writes a theme folder and compares the result |

## Install them

They are in `.obsidian/plugins/slides-plus/skills` in your vault, once the plugin has run. Copy them to where your agent looks for skills:

| Agent | In your vault | For all folders |
| --- | --- | --- |
| **Shared standard**, for all below except Claude Code | `.agents/skills` | `~/.agents/skills` |
| [Claude Code](https://code.claude.com/docs/en/skills) | `.claude/skills` | `~/.claude/skills` |
| [Codex](https://developers.openai.com/codex/skills) | `.agents/skills` | `~/.agents/skills` |
| [GitHub Copilot](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills) | `.github/skills`, `.agents/skills` or `.claude/skills` | `~/.copilot/skills` or `~/.agents/skills` |
| [OpenCode](https://opencode.ai/docs/skills) | `.opencode/skills`, `.agents/skills` or `.claude/skills` | `~/.config/opencode/skills`, `~/.agents/skills` or `~/.claude/skills` |
| [Gemini CLI](https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/skills.md) | `.gemini/skills` or `.agents/skills` | `~/.gemini/skills` or `~/.agents/skills` |

One copy in `.agents/skills` is enough for most agents. Run this in the folder of your vault:

::: code-group

```powershell [Windows]
Copy-Item -Recurse -Force .obsidian/plugins/slides-plus/skills/* (New-Item -ItemType Directory -Force .agents/skills)
```

```sh [macOS and Linux]
mkdir -p .agents/skills && cp -R .obsidian/plugins/slides-plus/skills/* .agents/skills/
```

:::

For Claude Code, write `.claude/skills` instead of `.agents/skills`. Copy them again after an update of the plugin.

Any other agent that can read files and run commands works, too. Tell it: *Read `.obsidian/plugins/slides-plus/skills/create-slides/SKILL.md` and follow it.*

You need [Node](https://nodejs.org) 22, and Chrome or Edge for pictures of the slides. `pptx-to-theme` also needs Python 3.

## Make a deck

1. Start the agent in the folder of your vault, so that it finds your notes, images and themes.
2. Say what the talk is about, for whom, and how long it is:

    > Make slides for a 15 minute talk for my research group from [[Field report]] and the plots in `Results/`. Use the theme `mine`.

3. The agent writes the note, runs `check`, saves [pictures](/reference/cli) of all slides and corrects what does not fit. It then lists what it was not sure about.
4. Open the note in Obsidian and go on yourself, or ask for changes: “Slide 4 is too full.”

An old presentation works as a source, too: “Turn `Old talk.pptx` into a deck.” The agent takes text, notes, pictures and videos out of the file.

## Make a theme

[Your company's template](/extend/themes#from-a-powerpoint-file) shows how to turn a PowerPoint file into a theme.

::: warning
The agent runs on your computer, and its provider sees the files it reads. Check whether you may share them, such as internal presentations.
:::
