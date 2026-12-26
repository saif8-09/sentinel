$env:SPRING_MAIL_HOST = "localhost"
$env:SPRING_MAIL_PORT = "1025"
$env:SPRING_MAIL_PROPERTIES_MAIL_SMTP_AUTH = "false"
$env:SPRING_MAIL_PROPERTIES_MAIL_SMTP_STARTTLS_ENABLE = "false"
$env:SENTINEL_MAIL_USER = "sentinel@localhost"
$env:SENTINEL_MAIL_PASSWORD = "unused"
$env:SENTINEL_MAIL_TO = "admin@localhost"
Push-Location "$PSScriptRoot\backend"
try { .\mvnw.cmd spring-boot:run } finally { Pop-Location }
