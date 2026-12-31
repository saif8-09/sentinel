param([Parameter(Mandatory)][string]$LanIp)
$ErrorActionPreference = "Stop"
$certs = Join-Path $PSScriptRoot "certs"
if (-not $env:SENTINEL_KEYSTORE_PASSWORD) { throw "SENTINEL_KEYSTORE_PASSWORD missing: open a new window." }
$keytool = (Get-Command keytool -ErrorAction SilentlyContinue).Source
if (-not $keytool) { $keytool = Join-Path $env:JAVA_HOME "bin\keytool.exe" }

function kt {
  $ErrorActionPreference = "Continue"
  & $keytool @args
  if ($LASTEXITCODE -ne 0) { throw "keytool failed: $($args[0])" }
}
$pw = @("-storepass:env", "SENTINEL_KEYSTORE_PASSWORD", "-storetype", "PKCS12")
$ca = "$certs\ca.p12"; $srv = "$certs\server-new.p12"; $crt = "$certs\ca-new.crt"
Remove-Item $ca, $srv, $crt, "$certs\server.csr", "$certs\server.crt" -ErrorAction SilentlyContinue

kt -genkeypair -alias ca -keyalg RSA -keysize 2048 -validity 365 -dname "CN=Sentinel Lab CA" -ext "bc:c=ca:true,pathlen:0" -ext "ku:c=keyCertSign" -keystore $ca @pw
kt -exportcert -rfc -alias ca -keystore $ca -file $crt @pw
kt -genkeypair -alias sentinel -keyalg RSA -keysize 2048 -validity 365 -dname "CN=sentinel" -keystore $srv @pw
kt -certreq -alias sentinel -keystore $srv -file "$certs\server.csr" @pw
kt -gencert -rfc -alias ca -keystore $ca -infile "$certs\server.csr" -outfile "$certs\server.crt" -validity 365 -ext "SAN=dns:localhost,ip:127.0.0.1,ip:192.168.56.1,ip:$LanIp" -ext "EKU=serverAuth" -ext "ku:c=digitalSignature,keyEncipherment" @pw
kt -importcert -noprompt -alias ca -keystore $srv -file $crt @pw
kt -importcert -alias sentinel -keystore $srv -file "$certs\server.crt" @pw

Move-Item -Force $srv "$certs\sentinel.p12"
Move-Item -Force $crt "$certs\sentinel.crt"
# the CA key is deleted so nobody can sign more certificates with it
Remove-Item $ca, "$certs\server.csr", "$certs\server.crt"
Import-Certificate -FilePath "$certs\sentinel.crt" -CertStoreLocation Cert:\CurrentUser\Root | Out-Null

$index = Join-Path $PSScriptRoot "frontend\index.html"
$html = [IO.File]::ReadAllText($index)
if ($html -notmatch "manifest.webmanifest") {
  $tags = '<link rel="manifest" href="/manifest.webmanifest" /><link rel="apple-touch-icon" href="/icon-180.png" /><meta name="apple-mobile-web-app-capable" content="yes" /><meta name="theme-color" content="#0b0f17" />'
  [IO.File]::WriteAllText($index, $html.Replace("</head>", "$tags</head>"))
}
Write-Host "OK: new certificate for $LanIp and mobile app tags added."
