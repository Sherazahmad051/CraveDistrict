# Verifies the whole solution: backend build/tests/audit/EF model check and the Angular tests/build.
# Usage: powershell -ExecutionPolicy Bypass -File .\verify.ps1 [-SkipBackend] [-SkipFrontend]
param([switch]$SkipBackend, [switch]$SkipFrontend)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$started = Get-Date

function Invoke-Step([string]$title, [scriptblock]$action) {
    Write-Host ''
    Write-Host "==> $title" -ForegroundColor Cyan
    & $action
    if ($LASTEXITCODE -ne 0) { throw "$title failed (exit code $LASTEXITCODE)." }
}

if ($SkipBackend -and $SkipFrontend) { throw 'Nothing to verify: both -SkipBackend and -SkipFrontend were given.' }

if (-not $SkipBackend) {
    if (-not (Get-Command 'dotnet' -ErrorAction SilentlyContinue)) { throw 'dotnet is not installed.' }
    Push-Location (Join-Path $root 'Server')
    try {
        Invoke-Step 'Restore backend tools' { dotnet tool restore }
        Invoke-Step 'Build backend (warnings are errors)' { dotnet build CraveDistrict.sln -warnaserror }
        Invoke-Step 'Test backend' { dotnet test CraveDistrict.sln --no-build }

        Write-Host ''
        Write-Host '==> Audit NuGet packages' -ForegroundColor Cyan
        $audit = & dotnet list CraveDistrict.sln package --vulnerable --include-transitive
        if ($LASTEXITCODE -ne 0) { throw "NuGet audit failed (exit code $LASTEXITCODE)." }
        $audit | ForEach-Object { Write-Host $_ }
        if ($audit -match 'has the following vulnerable packages') { throw 'Vulnerable NuGet packages were reported.' }

        Invoke-Step 'Check EF Core model has no pending changes' {
            dotnet ef migrations has-pending-model-changes --project CraveDistrict.Infrastructure --startup-project CraveDistrict.API --no-build
        }
    } finally {
        Pop-Location
    }
}

if (-not $SkipFrontend) {
    if (-not (Get-Command 'npm' -ErrorAction SilentlyContinue)) { throw 'npm is not installed.' }
    Push-Location (Join-Path $root 'Client\crave-district-web')
    try {
        if (-not (Test-Path 'node_modules')) { Invoke-Step 'Install frontend packages' { npm ci } }
        Invoke-Step 'Test frontend' { npm run test:ci }
        Invoke-Step 'Build frontend' { npm run build }
    } finally {
        Pop-Location
    }
}

Write-Host ''
Write-Host ("All checks passed in {0:n0}s." -f ((Get-Date) - $started).TotalSeconds) -ForegroundColor Green
