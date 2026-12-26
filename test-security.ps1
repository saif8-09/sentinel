$api = "http://localhost:8080/api"
function Code($url, $headers, $method = "Get") {
  try { (Invoke-WebRequest $url -Headers $headers -Method $method -UseBasicParsing).StatusCode }
  catch { [int]$_.Exception.Response.StatusCode }
}
function Auth($u, $p) { @{ Authorization = "Basic " + [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("${u}:$p")) } }

"1) no login (expect 401): " + (Code "$api/resources" @{})
$pw = [System.Net.NetworkCredential]::new('', (Read-Host "Admin password" -AsSecureString)).Password
$H = Auth "admin" $pw
"2) admin (expect admin / ROLE_ADMIN):"
try { Invoke-RestMethod "$api/me" -Headers $H | Format-List } catch { $_.Exception.Message }
try { Invoke-RestMethod "$api/users" -Method Post -Headers $H -ContentType "application/json" -Body '{"username":"viewer","password":"Viewer-2026!","role":"VIEWER"}' } catch { "viewer: " + $_.Exception.Message }
$V = Auth "viewer" "Viewer-2026!"
"3) viewer read (expect 200): " + (Code "$api/resources" $V)
"   viewer write (expect 403): " + (Code "$api/checks/999999" $V "Delete")
Start-Sleep 15
docker compose exec db psql -U sentinel -d sentinel -c "SELECT resource_id, now() - max(time) AS age FROM metrics WHERE name='cpu' GROUP BY resource_id ORDER BY 1;"
