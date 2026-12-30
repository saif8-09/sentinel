$ErrorActionPreference = "Stop"
$certs = Join-Path $PSScriptRoot "certs"
$p12 = Join-Path $certs "sentinel.p12"
$crt = Join-Path $certs "sentinel.crt"
if (Test-Path $p12) { throw "certs\sentinel.p12 already exists: nothing changed." }

$keytool = (Get-Command keytool -ErrorAction SilentlyContinue).Source
if (-not $keytool -and $env:JAVA_HOME) { $keytool = Join-Path $env:JAVA_HOME "bin\keytool.exe" }
if (-not $keytool) { throw "keytool not found: set JAVA_HOME to your JDK 21 folder." }

function New-Secret {
  $b = New-Object byte[] 32
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
  -join ($b | ForEach-Object { $_.ToString("x2") })
}
$pass = New-Secret
$token = New-Secret

New-Item -ItemType Directory -Force $certs | Out-Null
Add-Content (Join-Path $PSScriptRoot ".gitignore") "`ncerts/"

$env:SENTINEL_KEYSTORE_PASSWORD = $pass
$ErrorActionPreference = "Continue"
& $keytool -genkeypair -alias sentinel -keyalg RSA -keysize 2048 -validity 365 -dname "CN=sentinel" -ext "SAN=dns:localhost,ip:127.0.0.1,ip:192.168.56.1" -ext "EKU=serverAuth" -storetype PKCS12 -keystore $p12 -storepass:env SENTINEL_KEYSTORE_PASSWORD
if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
& $keytool -exportcert -rfc -alias sentinel -keystore $p12 -storepass:env SENTINEL_KEYSTORE_PASSWORD -file $crt
if ($LASTEXITCODE -ne 0) { throw "certificate export failed" }
$ErrorActionPreference = "Stop"

$vars = @{ SENTINEL_KEYSTORE = $p12; SENTINEL_KEYSTORE_PASSWORD = $pass; SENTINEL_TOKEN = $token }
foreach ($k in $vars.Keys) {
  [Environment]::SetEnvironmentVariable($k, $vars[$k], "User")
  Set-Item "env:$k" $vars[$k]
}
Import-Certificate -FilePath $crt -CertStoreLocation Cert:\CurrentUser\Root | Out-Null
Write-Host "OK: certificate created and trusted, secrets saved as user variables."
