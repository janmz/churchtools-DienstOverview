# Local checks on Windows: runs scripts/ci.sh with Git Bash, so both
# platforms execute exactly the same steps.
# $env:SKIP_STATICCHECK = "1" / $env:SKIP_EXTENSION = "1" skip parts.
$ErrorActionPreference = "Stop"

$bash = Get-Command bash -ErrorAction SilentlyContinue
if (-not $bash) {
    Write-Host "bash nicht gefunden – Git for Windows installieren oder scripts/ci.sh direkt ausführen."
    exit 1
}
& $bash.Source (Join-Path $PSScriptRoot "ci.sh")
exit $LASTEXITCODE
