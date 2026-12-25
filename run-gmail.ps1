foreach ($v in "SPRING_MAIL_HOST","SPRING_MAIL_PORT","SPRING_MAIL_PROPERTIES_MAIL_SMTP_AUTH","SPRING_MAIL_PROPERTIES_MAIL_SMTP_STARTTLS_ENABLE") { Remove-Item "Env:$v" -ErrorAction SilentlyContinue }
$env:SENTINEL_MAIL_USER = Read-Host "Gmail address (sender)"
$env:SENTINEL_MAIL_PASSWORD = ([System.Net.NetworkCredential]::new('', (Read-Host "App password" -AsSecureString)).Password) -replace '\s',''
$env:SENTINEL_MAIL_TO = Read-Host "Send alerts to (email)"
Set-Location "$PSScriptRoot\backend"
.\mvnw.cmd spring-boot:run
