<#
Merge the branches listed in features.json into early access, then build.

    git ea-merge                  merge, build and test
    git ea-merge -Deploy          also install in the configured vault
    git ea-merge -Push            also push the integration branches
    git ea-merge -List            show what would be merged

Branches come from the primary checkout, so they do not have to be pushed.
Merged branches are skipped. After a conflict, resolve and commit it where the
message says, then run the same command again.
#>
[CmdletBinding()]
param(
    [switch]$List,
    [switch]$Push,
    [switch]$Deploy,
    [switch]$Install,
    [switch]$Quick,
    [string]$Vault
)
$ErrorActionPreference = 'Stop'
# Git sets these for aliases. They would override every -C below.
Remove-Item Env:GIT_DIR, Env:GIT_WORK_TREE, Env:GIT_PREFIX -ErrorAction Ignore

function Invoke-Git {
    param([string]$Repository, [string[]]$Arguments)
    $output = git -C $Repository @Arguments
    if ($LASTEXITCODE -ne 0) { throw "git $Arguments failed in $Repository" }
    $output
}

function Assert-Clean {
    param([string]$Repository, [string]$Branch)
    if ((Invoke-Git $Repository @('branch', '--show-current')) -ne $Branch) {
        throw "$Repository is not on $Branch."
    }
    $changes = Invoke-Git $Repository @('status', '--porcelain', '--untracked-files=no', '--ignore-submodules=all')
    if ($changes) { throw "Commit or undo the changes in $Repository first." }
}

function Merge-Branch {
    param([string]$Repository, [string]$Name, [string]$Commit)
    git -C $Repository merge-base --is-ancestor $Commit HEAD
    if ($LASTEXITCODE -eq 0) { Write-Host "  $Name is already merged"; return }
    $new = Invoke-Git $Repository @('rev-list', '--count', "HEAD..$Commit")
    Write-Host "  $Name has $new new commit(s)"
    if ($List) { return }
    # The submodule pointer is set below, from the browser branches.
    git -C $Repository merge --no-ff -m "Merge $Name into early access" $Commit
    if ($LASTEXITCODE -ne 0) {
        if ((git -C $Repository diff --name-only --diff-filter=U) -eq 'reveal-dist') {
            Invoke-Git $Repository @('add', 'reveal-dist')
            Invoke-Git $Repository @('commit', '--quiet', '--no-edit')
            return
        }
        throw "Conflict in $Repository. Resolve it, commit, then run this again."
    }
}

$root = $PSScriptRoot
$browser = Join-Path $root 'reveal-dist'
$primary = (Invoke-Git $root @('worktree', 'list', '--porcelain'))[0] -replace '^worktree ', ''
$features = Get-Content (Join-Path $root 'features.json') -Raw | ConvertFrom-Json

Assert-Clean $browser 'early-access-reveal-dist'
Assert-Clean $root 'early-access'

Write-Host 'Browser branches'
foreach ($branch in $features.browser) {
    Invoke-Git $browser @('fetch', '--quiet', "$primary/reveal-dist", $branch)
    Merge-Branch $browser $branch (Invoke-Git $browser @('rev-parse', 'FETCH_HEAD'))
}
Write-Host 'Plugin branches'
foreach ($branch in $features.features) {
    Merge-Branch $root $branch (Invoke-Git $root @('rev-parse', '--verify', "refs/heads/$branch"))
}
if ($List) { return }

if ((Invoke-Git $root @('rev-parse', 'HEAD:reveal-dist')) -ne (Invoke-Git $browser @('rev-parse', 'HEAD'))) {
    Invoke-Git $root @('add', 'reveal-dist')
    Invoke-Git $root @('commit', '--quiet', '-m', 'Update the browser part of early access', '--', 'reveal-dist')
}

$build = @{ Deploy = $Deploy; Install = $Install; Quick = $Quick }
if ($Vault) { $build.Vault = $Vault }
& (Join-Path $root 'build.ps1') @build

if ($Push) {
    # The browser part goes first, because the plugin refers to it.
    Invoke-Git $browser @('push', 'origin', 'early-access-reveal-dist')
    Invoke-Git $root @('push', 'origin', 'early-access')
}
