$ErrorActionPreference = 'Stop'
$taskRoot = 'C:\Users\utente\Desktop\seria-a-2026-27'
$taskEvidence = Join-Path $taskRoot 'output\lineup-run-cleanup-2026-12-31'
$taskRuns = (Resolve-Path -LiteralPath (Join-Path $taskRoot 'output\lineup-admin\runs')).Path
$taskPlan = Get-Content -LiteralPath (Join-Path $taskEvidence 'plan.json') -Raw | ConvertFrom-Json
$taskPlanTime = ([datetime]$taskPlan.createdAt).ToUniversalTime()
if ($taskPlan.runsRoot -ne $taskRuns -or $taskPlan.candidates.Count -ne 16) { throw 'Unexpected cleanup plan' }

# No running workspace Node process may write or consume these staged runs.
$taskProcesses = @(Get-CimInstance Win32_Process -Filter "Name = 'node.exe'")
foreach ($taskProcess in $taskProcesses) {
    if (-not $taskProcess.CommandLine) { throw 'Cannot inspect Node command line' }
    if ($taskProcess.CommandLine -match [regex]::Escape($taskRoot) -or $taskProcess.CommandLine -match 'lineup-admin|preview-stage\.cjs') {
        throw "Workspace Node process active: $($taskProcess.ProcessId)"
    }
}
$taskProcesses | Select-Object ProcessId,ParentProcessId,CommandLine | ConvertTo-Json -Depth 3 | Set-Content -LiteralPath (Join-Path $taskEvidence 'processes-before-removal.json')

# Validate every resolved target and its contents before deleting any target.
$taskTargets = @()
foreach ($taskRun in $taskPlan.candidates) {
    if ($taskRun.id -notmatch '^[a-f0-9-]{36}$') { throw 'Invalid run ID' }
    $taskExpected = Join-Path $taskRuns $taskRun.id
    $taskResolved = (Resolve-Path -LiteralPath $taskExpected).Path
    if ($taskResolved -ne $taskRun.path -or [IO.Path]::GetDirectoryName($taskResolved) -ne $taskRuns) { throw 'Target outside run directory' }
    $taskEntry = Get-Item -LiteralPath $taskResolved -Force
    if ($taskEntry.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Reparse point refused' }
    $taskContents = @(Get-ChildItem -LiteralPath $taskResolved -Recurse -Force)
    if (@($taskContents | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint }).Count) { throw 'Nested reparse point refused' }
    $taskFiles = @($taskContents | Where-Object { -not $_.PSIsContainer })
    $taskBytes = ($taskFiles | Measure-Object -Property Length -Sum).Sum
    if ($taskFiles.Count -ne $taskRun.count -or $taskBytes -ne $taskRun.bytes) { throw 'Run changed since inventory' }
    if (@($taskFiles | Where-Object { $_.LastWriteTimeUtc -gt $taskPlanTime }).Count) { throw 'Run recently modified' }
    foreach ($taskArchived in $taskRun.archived) {
        $taskArchive = Join-Path $taskEvidence $taskArchived.target
        if ((Get-FileHash -LiteralPath $taskArchive -Algorithm SHA256).Hash.ToLowerInvariant() -ne $taskArchived.sha256) { throw 'Archive fingerprint mismatch' }
    }
    $taskTargets += $taskResolved
}

$taskRemoved = @()
foreach ($taskTarget in $taskTargets) {
    Remove-Item -LiteralPath $taskTarget -Recurse -Force
    if (Test-Path -LiteralPath $taskTarget) { throw 'Run deletion incomplete' }
    $taskRemoved += $taskTarget
    $taskRemoved | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $taskEvidence 'removed-paths.json')
    Write-Output "Removed run: $(Split-Path -Path $taskTarget -Leaf)"
}
