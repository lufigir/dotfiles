#requires -Version 7
[CmdletBinding()]
param(
    [switch]$Apply,
    [switch]$CompactVhdx,
    [string]$Drive = 'C'
)

$ErrorActionPreference = 'Stop'
$Drive = $Drive.Substring(0, 1).ToUpperInvariant()
$mode = $Apply ? 'APPLY' : 'DRY RUN'
$CodeRoot = 'D:\Code'
$WorktreeRoots = @('C:\dev\worktrees', 'D:\Code\worktrees')
$BuildDirs = @('node_modules', '.next', '.next-verify', '.turbo')
$script:Total = 0L

$SizeScript = @'
param([string]$Path)
if (-not (Test-Path -LiteralPath $Path)) { return 0L }
$dest = Join-Path ([IO.Path]::GetTempPath()) ('size-probe-' + [guid]::NewGuid().ToString('N'))
$lines = robocopy $Path $dest /L /S /XJ /NJH /NFL /NDL /NP /R:0 /W:0 /MT:16 /BYTES 2>$null
$rows = @($lines | Where-Object { $_ -match '^\s*\S+\s*:\s+\d+\s+\d+\s+\d+' })
if ($rows.Count -lt 3) { return 0L }
[long]([regex]::Match($rows[2], ':\s+(\d+)').Groups[1].Value)
'@

function Get-DirBytes([string]$Path) {
    & ([scriptblock]::Create($SizeScript)) $Path
}

function Format-Gb([long]$Bytes) {
    '{0,8:N2} GB' -f ($Bytes / 1GB)
}

function ConvertFrom-DockerSize([string]$Text) {
    $m = [regex]::Match($Text, '([\d.]+)\s*([kKMGT]?)B')
    if (-not $m.Success) { return 0L }
    $factor = switch ($m.Groups[2].Value.ToUpperInvariant()) {
        'K' { 1e3 } 'M' { 1e6 } 'G' { 1e9 } 'T' { 1e12 } default { 1 }
    }
    [long]([double]::Parse($m.Groups[1].Value, [cultureinfo]::InvariantCulture) * $factor)
}

function ConvertTo-LongPath([string]$Path) {
    if ($Path.StartsWith('\\?\')) { $Path } else { '\\?\' + $Path }
}

function Get-FullKey([string]$Path) {
    [IO.Path]::GetFullPath($Path).TrimEnd('\').ToLowerInvariant()
}

function Test-OnDrive([string]$Path) {
    $Path -and $Path.StartsWith("${Drive}:", [StringComparison]::OrdinalIgnoreCase)
}

function Get-FreeBytes {
    ([IO.DriveInfo]::new($Drive)).AvailableFreeSpace
}

function Write-Section([string]$Title) {
    Write-Host ''
    Write-Host "== $Title" -ForegroundColor Cyan
}

function Write-Line([string]$Label, [long]$Bytes, [string]$Note = '') {
    $verb = $Apply ? 'freed' : 'would free'
    Write-Host ('  {0,-34} {1}  {2} {3}' -f $Label, (Format-Gb $Bytes), $verb, $Note)
}

function Write-Skip([string]$Label, [string]$Reason) {
    Write-Host ('  {0,-34} skipped: {1}' -f $Label, $Reason) -ForegroundColor DarkGray
}

function Invoke-Step([string]$Name, [scriptblock]$Body) {
    Write-Section $Name
    try { & $Body }
    catch { Write-Host "  failed: $($_.Exception.Message)" -ForegroundColor Yellow }
}

function Remove-Tree([string]$Path) {
    $long = ConvertTo-LongPath $Path
    Remove-Item -LiteralPath $long -Recurse -Force -ErrorAction SilentlyContinue
    if (Test-Path -LiteralPath $long) {
        cmd /c rd /s /q "`"$long`"" 2>$null
    }
}

function Test-Admin {
    $id = [Security.Principal.WindowsIdentity]::GetCurrent()
    ([Security.Principal.WindowsPrincipal]::new($id)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Get-RegisteredWorktrees {
    $repos = @(Get-ChildItem -LiteralPath $CodeRoot -Directory -Force -ErrorAction SilentlyContinue |
        Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName '.git') })
    foreach ($repo in $repos) {
        git -C $repo.FullName worktree list --porcelain 2>$null |
            Where-Object { $_ -like 'worktree *' } |
            ForEach-Object { $_.Substring(9).Trim() }
    }
}

$freeBefore = Get-FreeBytes
Write-Host "clean-disk ($mode) on ${Drive}: free now $(Format-Gb $freeBefore) of $(Format-Gb ([IO.DriveInfo]::new($Drive)).TotalSize)"

Invoke-Step '1. Temp files older than 7 days' {
    $temp = $env:TEMP
    if (-not (Test-OnDrive $temp)) { Write-Skip $temp "not on ${Drive}:"; return }
    $cutoff = (Get-Date).AddDays(-7)
    $freed = 0L
    $count = 0
    foreach ($item in Get-ChildItem -LiteralPath $temp -Force -ErrorAction SilentlyContinue) {
        if ($item.LastWriteTime -ge $cutoff) { continue }
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
        $before = $item.PSIsContainer ? (Get-DirBytes $item.FullName) : $item.Length
        if ($Apply) {
            Remove-Tree $item.FullName
            $after = (Test-Path -LiteralPath $item.FullName) ? ($item.PSIsContainer ? (Get-DirBytes $item.FullName) : $item.Length) : 0L
            $freed += $before - $after
        }
        else { $freed += $before }
        $count++
    }
    Write-Line "$temp ($count entries)" $freed
    $script:Total += $freed
}

Invoke-Step '2. Package caches (own CLIs)' {
    $caches = @(
        @{ Tool = 'pnpm'; Dir = { pnpm store path }; Clean = { pnpm store prune }; Note = '(upper bound, prune keeps referenced packages)' }
        @{ Tool = 'npm'; Dir = { npm config get cache }; Clean = { npm cache clean --force } }
        @{ Tool = 'pip'; Dir = { pip cache dir }; Clean = { pip cache purge } }
        @{ Tool = 'uv'; Dir = { uv cache dir }; Clean = { uv cache clean } }
        @{ Tool = 'yarn'; Dir = { yarn cache dir }; Clean = { yarn cache clean } }
    )
    foreach ($cache in $caches) {
        if (-not (Get-Command $cache.Tool -ErrorAction SilentlyContinue)) { Write-Skip $cache.Tool 'not installed'; continue }
        try {
            $dir = ((& $cache.Dir 2>$null) | Select-Object -First 1)
            if (-not $dir -or -not (Test-Path -LiteralPath $dir)) { Write-Skip $cache.Tool 'no cache directory'; continue }
            if (-not (Test-OnDrive $dir)) { Write-Skip $cache.Tool "cache not on ${Drive}:"; continue }
            $before = Get-DirBytes $dir
            if ($Apply) {
                & $cache.Clean *> $null
                $freed = [Math]::Max(0L, $before - (Get-DirBytes $dir))
            }
            else { $freed = $before }
            Write-Line $cache.Tool $freed $cache.Note
            $script:Total += $freed
        }
        catch { Write-Skip $cache.Tool $_.Exception.Message }
    }
}

$dockerUp = $false
if (Get-Command docker -ErrorAction SilentlyContinue) {
    docker info --format '{{.ServerVersion}}' *> $null
    $dockerUp = $LASTEXITCODE -eq 0
}

Invoke-Step '3. Docker (build cache and dangling images only)' {
    if (-not $dockerUp) { Write-Skip 'docker' 'not installed or daemon not running'; return }
    if ($Apply) {
        $builder = (docker builder prune -f 2>&1 | Out-String)
        $image = (docker image prune -f 2>&1 | Out-String)
        $builderBytes = ConvertFrom-DockerSize ([regex]::Match($builder, 'Total:\s*(.+)').Groups[1].Value)
        $imageBytes = ConvertFrom-DockerSize ([regex]::Match($image, 'Total reclaimed space:\s*(.+)').Groups[1].Value)
    }
    else {
        $df = docker system df --format '{{json .}}' | ForEach-Object { $_ | ConvertFrom-Json }
        $cacheRow = $df | Where-Object { $_.Type -eq 'Build Cache' }
        $builderBytes = $cacheRow ? (ConvertFrom-DockerSize $cacheRow.Reclaimable) : 0L
        $imageBytes = 0L
        foreach ($size in docker images -f dangling=true --format '{{.Size}}') { $imageBytes += ConvertFrom-DockerSize $size }
    }
    Write-Line 'docker builder prune' $builderBytes
    Write-Line 'docker image prune (dangling)' $imageBytes
    $script:Total += $builderBytes + $imageBytes
}

Invoke-Step '4. Docker / WSL VHDX compaction' {
    $vhdx = [System.Collections.Generic.Dictionary[string, string]]::new()
    $dockerDisks = Join-Path $env:LOCALAPPDATA 'Docker\wsl'
    if (Test-Path -LiteralPath $dockerDisks) {
        Get-ChildItem -LiteralPath $dockerDisks -Recurse -Filter '*.vhdx' -File -ErrorAction SilentlyContinue |
            ForEach-Object { $vhdx[(Get-FullKey $_.FullName)] = $_.FullName }
    }
    $lxss = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Lxss'
    if (Test-Path $lxss) {
        Get-ChildItem $lxss | ForEach-Object {
            $base = ($_ | Get-ItemProperty).BasePath
            if ($base) {
                $file = Join-Path ($base -replace '^\\\\\?\\', '') 'ext4.vhdx'
                if (Test-Path -LiteralPath $file) { $vhdx[(Get-FullKey $file)] = $file }
            }
        }
    }
    $disks = @($vhdx.Values | Where-Object { Test-OnDrive $_ })
    if ($disks.Count -eq 0) { Write-Skip 'vhdx' "none found on ${Drive}:"; return }
    foreach ($disk in $disks) {
        Write-Host ('  {0,-34} {1}  {2}' -f 'current size', (Format-Gb (Get-Item -LiteralPath $disk).Length), $disk)
    }
    if (-not $CompactVhdx) { Write-Skip 'compaction' 'pass -CompactVhdx to compact (stops Docker Desktop and WSL)'; return }
    if (-not $Apply) { Write-Host '  would stop Docker Desktop, run wsl --shutdown and compact the disks above (needs -Apply)'; return }
    if (-not (Test-Admin)) { Write-Host '  not elevated: rerun this command from an administrator PowerShell 7 window' -ForegroundColor Yellow; return }
    if ($dockerUp) {
        $running = @(docker ps -q)
        if ($running.Count -gt 0) {
            Write-Host "  $($running.Count) container(s) running: stop them first, compaction aborted" -ForegroundColor Yellow
            return
        }
    }
    Get-Process -Name 'Docker Desktop', 'com.docker.backend', 'com.docker.proxy' -ErrorAction SilentlyContinue | Stop-Process -Force
    wsl --shutdown
    Start-Sleep -Seconds 5
    $sizes = @{}
    foreach ($disk in $disks) { $sizes[$disk] = (Get-Item -LiteralPath $disk).Length }
    $useHyperV = [bool](Get-Command Optimize-VHD -ErrorAction SilentlyContinue)
    foreach ($disk in $disks) {
        try {
            if ($useHyperV) { Optimize-VHD -Path $disk -Mode Full }
            else {
                $dpFile = Join-Path ([IO.Path]::GetTempPath()) "compact-$([guid]::NewGuid().ToString('N')).txt"
                Set-Content -LiteralPath $dpFile -Value @("select vdisk file=`"$disk`"", 'attach vdisk readonly', 'compact vdisk', 'detach vdisk')
                try { diskpart /s $dpFile | Out-Null } finally { Remove-Item -LiteralPath $dpFile -Force -ErrorAction SilentlyContinue }
            }
            $freed = [Math]::Max(0L, $sizes[$disk] - (Get-Item -LiteralPath $disk).Length)
            Write-Line (Split-Path $disk -Leaf) $freed
            $script:Total += $freed
        }
        catch { Write-Skip $disk $_.Exception.Message }
    }
    Write-Host '  Docker Desktop and WSL are now stopped; start Docker Desktop again when you need it.' -ForegroundColor Yellow
}

Invoke-Step '5. Git worktrees' {
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Write-Skip 'git' 'not installed'; return }
    $repos = @(Get-ChildItem -LiteralPath $CodeRoot -Directory -Force -ErrorAction SilentlyContinue |
        Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName '.git') })
    foreach ($repo in $repos) {
        $pruneArgs = $Apply ? @('worktree', 'prune', '-v') : @('worktree', 'prune', '--dry-run', '-v')
        $out = @(git -C $repo.FullName @pruneArgs 2>&1)
        if ($out.Count -gt 0) { Write-Host "  $($repo.Name): $($out.Count) stale worktree record(s) $($Apply ? 'pruned' : 'to prune')" }
    }
    Write-Host "  git worktree prune $($Apply ? 'ran' : 'checked') in $($repos.Count) repo(s) under $CodeRoot"

    $registered = @(Get-RegisteredWorktrees | ForEach-Object { Get-FullKey $_ }) | Sort-Object -Unique
    $isRegistered = { param($key) $registered -contains $key }
    $hasRegisteredBelow = { param($key) [bool]($registered | Where-Object { $_.StartsWith($key + '\') } | Select-Object -First 1) }

    $orphans = [System.Collections.Generic.List[string]]::new()
    foreach ($root in $WorktreeRoots) {
        if (-not (Test-Path -LiteralPath $root)) { continue }
        foreach ($child in Get-ChildItem -LiteralPath $root -Directory -Force -ErrorAction SilentlyContinue) {
            $key = Get-FullKey $child.FullName
            if (& $isRegistered $key) { continue }
            if (& $hasRegisteredBelow $key) {
                foreach ($grand in Get-ChildItem -LiteralPath $child.FullName -Directory -Force -ErrorAction SilentlyContinue) {
                    $gkey = Get-FullKey $grand.FullName
                    if ((& $isRegistered $gkey) -or (& $hasRegisteredBelow $gkey)) { continue }
                    $orphans.Add($grand.FullName)
                }
            }
            else { $orphans.Add($child.FullName) }
        }
    }

    if ($orphans.Count -eq 0) { Write-Host '  no orphan worktree folders'; return }
    foreach ($orphan in $orphans) {
        $item = Get-Item -LiteralPath $orphan -Force
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { Write-Skip $orphan 'junction or symlink'; continue }
        $size = Get-DirBytes $orphan
        $hasGit = [bool](Get-ChildItem -LiteralPath $orphan -Force -Filter '.git' -Recurse -Depth 2 -ErrorAction SilentlyContinue | Select-Object -First 1)
        if ($hasGit) { Write-Host ('  orphan {0}  {1}  has .git, kept' -f (Format-Gb $size), $orphan); continue }
        if (-not $Apply) { Write-Host ('  orphan {0}  {1}  would delete' -f (Format-Gb $size), $orphan); $script:Total += $size; continue }
        Remove-Tree $orphan
        $left = (Test-Path -LiteralPath (ConvertTo-LongPath $orphan)) ? (Get-DirBytes $orphan) : 0L
        Write-Host ('  orphan {0}  {1}  deleted{2}' -f (Format-Gb ($size - $left)), $orphan, ($left -gt 0 ? " ($(Format-Gb $left) left)" : ''))
        $script:Total += $size - $left
    }
}

Invoke-Step '6. Build leftovers in worktrees (report only)' {
    $base = 'C:\dev\worktrees'
    $worktrees = @(Get-RegisteredWorktrees | Where-Object { $_ -and (Get-FullKey $_).StartsWith((Get-FullKey $base) + '\') } | Sort-Object -Unique)
    if ($worktrees.Count -eq 0) { Write-Host "  no registered worktrees under $base"; return }
    foreach ($wt in $worktrees) {
        $path = $wt -replace '/', '\'
        if (-not (Test-Path -LiteralPath $path)) { continue }
        $parts = foreach ($dir in $BuildDirs) {
            $full = Join-Path $path $dir
            if (Test-Path -LiteralPath $full) { '{0} {1:N2} GB' -f $dir, ((Get-DirBytes $full) / 1GB) }
        }
        Write-Host ('  {0}: {1}' -f $path, ($parts ? ($parts -join ', ') : 'none'))
    }
}

Write-Section 'Top consumers (largest folders, one level deep)'
$roots = [ordered]@{
    $env:USERPROFILE  = @('AppData')
    $env:LOCALAPPDATA = @()
    $env:APPDATA      = @()
}
foreach ($root in $roots.Keys) {
    if (-not (Test-Path -LiteralPath $root)) { continue }
    $skip = $roots[$root]
    $dirs = @(Get-ChildItem -LiteralPath $root -Directory -Force -ErrorAction SilentlyContinue |
        Where-Object { $skip -notcontains $_.Name -and -not ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) })
    $sized = $dirs | ForEach-Object -ThrottleLimit 8 -Parallel {
        [pscustomobject]@{ Name = $_.Name; Bytes = (& ([scriptblock]::Create($using:SizeScript)) $_.FullName) }
    }
    Write-Host "  $root" -ForegroundColor White
    $sized | Sort-Object Bytes -Descending | Select-Object -First 15 |
        ForEach-Object { Write-Host ('    {0}  {1}' -f (Format-Gb $_.Bytes), $_.Name) }
}

$freeAfter = Get-FreeBytes
Write-Section 'Summary'
Write-Host "  $($Apply ? 'freed by steps' : 'would free'): $(Format-Gb $script:Total)"
Write-Host "  ${Drive}: free now $(Format-Gb $freeAfter) (was $(Format-Gb $freeBefore))"
if (-not $Apply) { Write-Host '  dry run: nothing was changed, rerun with -Apply to clean' }
