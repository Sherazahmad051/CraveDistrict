# Opens the API and the website in two windows.
$api = Join-Path $PSScriptRoot 'Server'
$web = Join-Path $PSScriptRoot 'Client\crave-district-web'
Start-Process powershell -ArgumentList '-NoExit', '-Command', "Set-Location -LiteralPath '$api'; dotnet run --project CraveDistrict.API --launch-profile https"
Start-Process powershell -ArgumentList '-NoExit', '-Command', "Set-Location -LiteralPath '$web'; npm start"
Write-Host 'Website: http://localhost:4200   API: https://localhost:7100'
