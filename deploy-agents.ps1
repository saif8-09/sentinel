$ErrorActionPreference = "Stop"
if (-not $env:SENTINEL_TOKEN) { throw "SENTINEL_TOKEN missing: open a new PowerShell window." }
$envFile = Join-Path $PSScriptRoot "certs\agent.env"
[IO.File]::WriteAllText($envFile, "SENTINEL_TOKEN=$env:SENTINEL_TOKEN`n")

Push-Location (Join-Path $PSScriptRoot "agent")
$env:GOOS = "linux"; $env:GOARCH = "amd64"
go build -o sentinel-agent .
$code = $LASTEXITCODE
Remove-Item env:GOOS, env:GOARCH
Pop-Location
if ($code -ne 0) { throw "go build failed" }

$key = "$env:USERPROFILE\.ssh\sentinel_lab"
$vms = @{ "srv-web" = "192.168.56.11"; "srv-app" = "192.168.56.12"; "srv-db" = "192.168.56.13" }
foreach ($name in $vms.Keys) {
  $target = "saif@$($vms[$name])"
  Write-Host "=== $name (type the VM password if asked)"
  scp -i $key "$PSScriptRoot\agent\sentinel-agent" "$PSScriptRoot\agent\install.sh" "$PSScriptRoot\certs\sentinel.crt" $envFile "${target}:/home/saif/"
  if ($LASTEXITCODE -ne 0) { throw "copy to $name failed" }
  ssh -t -i $key $target "sed -i 's/\r$//' /home/saif/install.sh && sudo bash /home/saif/install.sh $name"
  if ($LASTEXITCODE -ne 0) { throw "install on $name failed" }
}
Remove-Item $envFile
