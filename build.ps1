[CmdletBinding()]
param(
    [string]$Vault,
    [switch]$Deploy,
    [switch]$Install,
    [switch]$Quick
)
$ErrorActionPreference = 'Stop'
# Git sets these for aliases. They would override every -C below.
Remove-Item Env:GIT_DIR, Env:GIT_WORK_TREE, Env:GIT_PREFIX -ErrorAction Ignore
$previousOutput = $env:OUTDIR
function Invoke-BuildStep {
    param([string]$Command, [string[]]$Arguments)
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Command $Arguments failed ($LASTEXITCODE)" }
}

Push-Location $PSScriptRoot
try {
    if ($Deploy -or $Vault) {
        if (!$Vault) { $Vault = git config --get slides.vault }
        if (!$Vault -or !(Test-Path -LiteralPath (Join-Path $Vault '.obsidian') -PathType Container)) {
            throw 'Pass -Vault with an existing Obsidian vault directory or set git config slides.vault.'
        }
        $target = Join-Path (Resolve-Path -LiteralPath $Vault).Path '.obsidian/plugins/slides-extended'
    }
    if (!(Test-Path reveal-dist/esbuild.config.mjs)) {
        Invoke-BuildStep git @('submodule','update','--init','--','reveal-dist')
    }
    $pin = git rev-parse HEAD:reveal-dist
    $browser = git -C reveal-dist rev-parse HEAD
    if (!$pin -or $browser -ne $pin) { throw 'Browser checkout differs from the early-access pin. Check git submodule status.' }
    $stage = Join-Path $PSScriptRoot 'build/early-access/current'
    $env:OUTDIR = $stage
    foreach ($project in @('.', 'reveal-dist')) {
        Push-Location $project
        try {
            # Remember which lockfile was installed, since merges change it.
            $lock = (Get-FileHash pnpm-lock.yaml).Hash
            $stamp = 'node_modules/.early-access-lock'
            $installed = if (Test-Path $stamp) { Get-Content $stamp } else { '' }
            if ($Install -or $installed -ne $lock) {
                Invoke-BuildStep pnpm @('install','--frozen-lockfile')
                Set-Content $stamp $lock
            }
            if (!$Quick -and $project -eq '.') {
                Invoke-BuildStep node @('node_modules/@biomejs/biome/bin/biome','check','src')
            }
            Invoke-BuildStep node @('esbuild.config.mjs','production')
            if (!$Quick) {
                Invoke-BuildStep node @('node_modules/jest/bin/jest.js','--runInBand')
            }
        } finally { Pop-Location }
    }
    foreach ($file in @('main.js','manifest.json','styles.css','distVersion.json','dist/reveal.js','template/reveal.html','components/cite.md','plugin/grid-editor.js','css/slides-extended.css')) {
        if (!(Test-Path -LiteralPath (Join-Path $stage $file) -PathType Leaf)) { throw "Missing $file" }
    }
    $manifest = Get-Content "$stage/manifest.json" -Raw | ConvertFrom-Json
    $distribution = Get-Content "$stage/distVersion.json" -Raw | ConvertFrom-Json
    if ($manifest.id -ne 'slides-extended' -or $manifest.version -ne $distribution.version) {
        throw 'Plugin identity or distribution version mismatch.'
    }
    Write-Host "Built $stage"
    if ($target) {
        New-Item -ItemType Directory -Force -Path $target | Out-Null
        Get-ChildItem -LiteralPath $stage | Where-Object Name -ne 'data.json' |
            Copy-Item -Destination $target -Recurse -Force
        Write-Host "Installed in $target. Reload the plugin in Obsidian."
    }
} finally {
    $env:OUTDIR = $previousOutput
    Pop-Location
}
