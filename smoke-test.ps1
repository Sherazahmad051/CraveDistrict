# Needs the API running on https://localhost:7100. Creates a REAL test order: use a development database only.
$ErrorActionPreference = 'Stop'
$api = 'https://localhost:7100/api/v1'
function Assert($ok, $name) { if (-not $ok) { throw "FAIL: $name" }; Write-Host "PASS: $name" -ForegroundColor Green }
function Status([scriptblock]$call) {
  try { & $call | Out-Null; return 200 } catch { return [int]$_.Exception.Response.StatusCode }
}
function Post($path, $body, $headers = @{}) {
  Invoke-RestMethod "$api/$path" -Method Post -Headers $headers -ContentType 'application/json' -Body ($body | ConvertTo-Json -Depth 5)
}

$products = Invoke-RestMethod "$api/products?pageSize=100"
$burger = $products | Where-Object { $_.slug -eq 'zinger-burger' }
Assert $burger 'menu contains the Zinger Burger'
$variant = $burger.variants | Where-Object { $_.name -eq 'Regular' }
$order = @{ name = 'Smoke Test'; phone = '03000000000'; type = 'Takeaway'
  lines = @(@{ productId = $burger.id; variantId = $variant.id; addonIds = @(); quantity = 2 }) }
$key = @{ 'Idempotency-Key' = [guid]::NewGuid().ToString() }
$first = Post 'orders' $order $key
$second = Post 'orders' $order $key
Assert ($first.number -eq $second.number) 'repeated submit creates one order'
Assert ($first.total -ge 2 * $variant.price) 'server calculates the total'
Assert ((Status { Invoke-RestMethod "$api/tracking/$($first.number)?token=wrong" }) -eq 404) 'tracking needs the right token'
Assert ((Status { Invoke-RestMethod "$api/admin/products" }) -eq 401) 'admin needs login'

$email = Read-Host 'Admin email'
$secure = Read-Host 'Admin password' -AsSecureString
$password = (New-Object System.Net.NetworkCredential('', $secure)).Password
$auth = @{ Authorization = "Bearer $((Post 'auth/login' @{ email = $email; password = $password }).accessToken)" }

$pay = "pos/orders/$($first.number)/payment"
Assert ((Status { Post $pay @{ method = 'Cash'; tendered = 1 } $auth }) -eq 409) 'underpayment rejected'
$cash = $first.total + 100
Assert ((Post $pay @{ method = 'Cash'; tendered = $cash } $auth).change -eq 100) 'change is correct'
foreach ($next in 'Preparing','Ready','Completed') { Post "orders/$($first.number)/status/$next" @{} $auth | Out-Null }
$track = Invoke-RestMethod "$api/tracking/$($first.number)?token=$($first.token)"
Assert ($track.status -eq 'Completed') 'status reaches Completed'
$receipt = Invoke-RestMethod "$api/print/receipt/$($first.number)" -Headers $auth
Assert ($receipt.total -eq $first.total) 'receipt matches the order'
$day = [DateTime]::UtcNow.AddHours(5).ToString('yyyy-MM-dd')
Assert ((Invoke-RestMethod "$api/reports/summary?from=$day&to=$day" -Headers $auth).sales -ge $first.total) 'report includes the sale'
