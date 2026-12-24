# Skills for AI agents

A skill is a Markdown file that tells an AI agent how to do a task. Two come with Slides++, for Claude Code, Codex and other agents that can read files:

| Skill | Ask for | What happens |
| --- | --- | --- |
| [create-slides](https://github.com/muelphil/obsidian-slides-plus/tree/main/skills/create-slides) | “Make slides from my notes on …” | The agent writes a deck, checks it with the command line and looks at the result |
| [pptx-to-theme](https://github.com/muelphil/obsidian-slides-plus/tree/main/skills/pptx-to-theme) | “Make a theme from this template.pptx” | It reads colors, fonts, layouts and images from the file and writes a theme folder |

## Use them

They are in the `skills` folder of the plugin, `.obsidian/plugins/slides-plus/skills`. Copy them to where your agent looks for skills, for Claude Code in your vault:

```powershell
Copy-Item -Recurse .obsidian/plugins/slides-plus/skills/* (New-Item -ItemType Directory -Force .claude/skills)
```

Other agents work, too. Tell them: *Read `.obsidian/plugins/slides-plus/skills/create-slides/SKILL.md` and follow it.*

Both need [Node](https://nodejs.org), and `pptx-to-theme` also needs Python 3. The agent runs on your computer and sees the files you give it, so think about what it may read.
