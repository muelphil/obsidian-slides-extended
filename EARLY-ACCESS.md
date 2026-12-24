# Early access

Use the original checkout for one feature at a time. The sibling worktree on
`early-access` is the combined plugin. The fork is `origin` and the maintainer
is `upstream`. Keep `main`, `reveal-dist` and `docs` as exact upstream mirrors.

## Build from any branch in the configured checkout

```powershell
git ea                     # build both components, check formatting and run tests
git ea -Deploy             # also install in the configured vault
git ea -Quick -Deploy      # skip Biome and Jest for rapid iteration
git ea -Vault 'D:\Vault'    # install in a different vault this time
git ea -Install            # refresh dependencies after lockfile changes
```

The command always builds the integration worktree, including local edits there.
Changes in the primary checkout enter the build only after you merge them.
Output is in `build/early-access/current`. Builds and installs overwrite matching
files and leave extra files in place. If you remove or rename assets, start
with an empty output folder. Installation replaces the installed Slides Extended
code under the same plugin ID, preserves data.json, and requires a plugin reload.
Use a test vault for experiments. Set the default with `git config slides.vault 'D:\Vault'`.

Dependencies are installed when a lockfile changed since the last build.

## Merge all features with one command

`features.json` in the integration worktree lists the branches of the plugin
and of reveal-dist. Commit in the primary checkout, then run:

```powershell
git ea-merge -List         # show what is new
git ea-merge               # merge every listed branch, then build and check
git ea-merge -Deploy       # also install in the configured vault
git ea-merge -Quick -Vault 'D:\Vault'   # skip checks, install in this vault
git ea-merge -Push         # also push early-access after the build
```

It refuses to run with uncommitted changes and stops at the first conflict.
Resolve the conflict in the integration worktree, commit, and run it again.

The engine branches build on each other: `feature/compiler`,
`feature/extensions`, `feature/cli`, `feature/authoring`, `feature/references`, `feature/liquid-tags`. Listing the last one
is enough. `feature/runtime` in reveal-dist holds the browser part.

## Add one feature

Run from the root of the primary checkout with a clean working tree.

```powershell
$ea = "$((Get-Location).Path)-early-access"
git switch -c feature/example main
# Implement, test and commit only this feature.
git push -u origin feature/example
git -C $ea merge --no-ff feature/example
git ea
# After successful checks
git -C $ea push origin early-access
```

Keep adding commits on the same feature branch and merge again as needed.
Resolve integration conflicts in the sibling worktree. Never merge early-access
back into a feature. For upstream review, open a PR from just the feature branch.

## Browser or documentation changes

Work inside the corresponding submodule. In the primary checkout its fork
remote is named `muelphil` and the upstream remote is `origin`. In the integration
worktree the submodules use the fork as `origin`. Check with `git remote -v`.
For example, after committing browser changes on a separate branch based on
upstream reveal-dist, run from the primary root:

```powershell
git -C reveal-dist push muelphil HEAD:feature/example-browser
git -C "$ea/reveal-dist" fetch origin
git -C "$ea/reveal-dist" merge --no-ff origin/feature/example-browser
git -C "$ea/reveal-dist" push origin early-access-reveal-dist
git -C $ea add reveal-dist
git -C $ea commit -m 'Include example browser changes'
git ea
git -C $ea push origin early-access
```

Use docs and early-access-docs for documentation. Keep pointer changes on
early-access only. For review, target each upstream branch separately.
When switching features, return clean submodules to their recorded commits
with `git submodule update --init`.

## Refresh upstream

Fetch upstream and origin. Fast-forward local main from upstream/main, then
push the three upstream tips to their matching fork mirrors with normal
fast-forward pushes. Investigate any divergence before proceeding. Merge the
new browser and docs tips into their integration branches first, push those
branches, then merge main into early-access. Resolve any pointer conflicts
with the tested integration commits, check .gitmodules keeps the fork URLs,
run the combined build, then push early-access. Retire a feature only after
confirming upstream includes its behavior.

## New machine

From a clone of the fork with Git, PowerShell 7, Node and pnpm installed:

```powershell
git remote add upstream https://github.com/ebullient/obsidian-slides-extended.git
git fetch upstream
$ea = "$((Get-Location).Path)-early-access"
git worktree add -b early-access $ea origin/early-access
git -C $ea submodule update --init
git -C "$ea/reveal-dist" switch early-access-reveal-dist
git -C "$ea/docs" switch early-access-docs
git config alias.ea ('!pwsh -NoProfile -File "' + ($ea -replace '\\','/') + '/build.ps1"')
git config alias.ea-merge ('!pwsh -NoProfile -File "' + ($ea -replace '\\','/') + '/merge.ps1"')
git ea -Install
```

Alternatively run `./build.ps1` from the integration worktree directly.
Configure the primary submodule remotes as described above before publishing.

## Feature inventory

- New engine from feature/authoring: comment commands, values, components with
  slots, theme folders, overlays, extensions, Pele diagrams, command line,
  editor support and settings pages. See [AUTHORING.md](AUTHORING.md).
- Drawn grids are written as `<!--grid-->`, or as `<grid>` in notes that use tags.
- Edit Mode and Show Grid from feature/edit-mode, review/grid-editor and review/grid-docs.
- Slide numbers and heading variables from feature/slide-number-templating.
- Optional per-slide YAML from feature/slide-yaml. Set `slideYaml: true` in
  frontmatter and put a fenced yaml block at the start of a slide.
- Optional layout wrapping from feature/enable-drop. Use `enableDrop: false`
  or the global toggle to let a theme handle positioning.
- The previous main is preserved at archive/main-before-sync. The archive/*
  branches mark historical commit boundaries and share history. Recover individual
  changes by cherry-picking or porting them onto current mirrors. Helmholtz,
  plugin injection, custom asset lookup and arbitrary frontmatter forwarding
  are archived. The previous mixed build remains on feature/pending-prs-merge.
