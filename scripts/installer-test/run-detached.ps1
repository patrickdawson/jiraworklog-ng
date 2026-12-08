<#
.SYNOPSIS
  Runs installer-test.ps1 in its own console and process, with a watchdog.

.DESCRIPTION
  Jobs hung at random in "Run the scenario": the runner stopped reporting,
  ignored the step and job timeouts and a cancel, and left no log. Electron
  once shared the runner's console and a ctrl event from the Restart Manager
  reached the runner (see installer-test.ps1). This keeps everything the test
  starts off the runner's console: Start-Process without -NoNewWindow gives
  the child a new (hidden) console. This script only waits, echoes the
  child's output into the step log, and after -TimeoutMinutes kills the
  child's whole tree and fails, so the step ends with a log either way.
#>
param(
  [Parameter(Mandatory)] [string] $Scenario,
  [Parameter(Mandatory)] [string] $NewInstaller,
  [string] $OldInstaller,
  [int] $TimeoutMinutes = 12
)

$ErrorActionPreference = "Stop"

$out = Join-Path $env:RUNNER_TEMP "scenario.out.log"
$err = Join-Path $env:RUNNER_TEMP "scenario.err.log"
$arguments = @("-NoProfile", "-File", "`"$PSScriptRoot\installer-test.ps1`"",
  "-Scenario", $Scenario, "-NewInstaller", "`"$NewInstaller`"")
if ($OldInstaller) { $arguments += @("-OldInstaller", "`"$OldInstaller`"") }
$p = Start-Process pwsh -PassThru -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $err `
  -ArgumentList $arguments
$null = $p.Handle # keep the handle, or ExitCode is empty after the exit
Write-Output "installer-test.ps1 runs as process $($p.Id) in its own console"

$deadline = (Get-Date).AddMinutes($TimeoutMinutes)
$shown = 0
function ShowNewLines {
  $lines = @(Get-Content $out -ErrorAction SilentlyContinue)
  if ($lines.Count -gt $script:shown) {
    $lines[$script:shown..($lines.Count - 1)] | Write-Output
    $script:shown = $lines.Count
  }
}

while (-not $p.WaitForExit(5000)) {
  ShowNewLines
  if ((Get-Date) -gt $deadline) {
    Write-Output "TIMEOUT after $TimeoutMinutes min, killing the process tree of $($p.Id)"
    taskkill /PID $p.Id /T /F | Write-Output
    ShowNewLines
    Get-Content $err -ErrorAction SilentlyContinue | Write-Output
    exit 1
  }
}
ShowNewLines
Get-Content $err -ErrorAction SilentlyContinue | Write-Output
exit $p.ExitCode
