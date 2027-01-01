# One-time setup. Safe to run again after fixing an error.
$ErrorActionPreference = 'Stop'
function Check { if ($LASTEXITCODE) { throw 'Step failed. Copy the first error above.' } }
foreach ($tool in 'dotnet','node','npm') { if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "$tool is not installed." } }
$server = Read-Host 'SQL Server name (press Enter for localhost\SQLEXPRESS)'
if ([string]::IsNullOrWhiteSpace($server)) { $server = 'localhost\SQLEXPRESS' }
$email = Read-Host 'Admin email'
$secure = Read-Host 'Admin password (10+ chars, upper, lower, number, symbol)' -AsSecureString
$password = (New-Object System.Net.NetworkCredential('', $secure)).Password

Set-Location (Join-Path $PSScriptRoot 'Server')
$bytes = New-Object byte[] 48
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$p = 'CraveDistrict.API'
dotnet user-secrets set 'Jwt:Key' ([Convert]::ToBase64String($bytes)) --project $p; Check
dotnet user-secrets set 'ConnectionStrings:Default' "Server=$server;Database=CraveDistrictDb;Trusted_Connection=True;TrustServerCertificate=True" --project $p; Check
dotnet user-secrets set 'Seed:Email' $email --project $p; Check
dotnet user-secrets set 'Seed:Password' $password --project $p; Check
# Versions live in Directory.Packages.props; the dotnet-ef tool is pinned in .config\dotnet-tools.json.
dotnet tool restore; Check
dotnet build CraveDistrict.sln; Check
if (-not (Test-Path 'CraveDistrict.Infrastructure\Persistence\Migrations\*_InitialCreate.cs')) {
  dotnet ef migrations add InitialCreate --project CraveDistrict.Infrastructure --startup-project $p --output-dir Persistence\Migrations; Check
}
dotnet test CraveDistrict.sln; Check
dotnet dev-certs https --trust

Set-Location (Join-Path $PSScriptRoot 'Client\crave-district-web')
npm install; Check
npm run build; Check
Set-Location $PSScriptRoot
Write-Host 'Setup complete. Run .\start.ps1' -ForegroundColor Green
