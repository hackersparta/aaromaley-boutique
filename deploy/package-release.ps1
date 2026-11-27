# Builds release.tgz for the server from the local stack (run from the project root in PowerShell):
#   powershell -File deploy\package-release.ps1 -Out <dir>
# Contents: project files the server needs + release/ (code volumes, database dump, settings).
# Left out: node_modules, .next, local env files with secrets, logs, backups, the Zscaler cert, sendsms.php.
param([Parameter(Mandatory)] [string]$Out)
# Native tools print warnings on stderr (e.g. mysqldump's password notice), so exit codes are checked instead.
$ErrorActionPreference = 'Continue'
function Check($what) { if ($LASTEXITCODE -ne 0) { throw "$what failed (exit $LASTEXITCODE)" } }
$root = 'C:\Projects\Aaromale'
$stage = Join-Path $Out 'stage'
if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
$rel = Join-Path $stage 'release'
New-Item -ItemType Directory -Force $rel | Out-Null
Set-Location $root

Write-Host '== database dump (inside the container, copied byte for byte)'
docker compose exec -T mysql sh -c 'mysqldump -uroot -paaromaley_root_dev_pw --single-transaction --routines --triggers --default-character-set=utf8mb4 --result-file=/tmp/release.sql aaromaley' 2>$null; Check 'database dump'
docker cp "$(docker compose ps -q mysql):/tmp/release.sql" (Join-Path $rel 'aaromaley.sql'); Check 'copying the dump'

Write-Host '== code volumes'
docker run --rm -v aaromaley_backend:/src:ro -v "${rel}:/out" alpine sh -c "cd /src && tar czf /out/backend.tgz --exclude='./storage/logs/*' --exclude='./storage/debugbar/*' --exclude='./storage/framework/cache/*' --exclude='./storage/framework/sessions/*' --exclude='./storage/framework/views/*' --exclude='./.env' --exclude='./vendor' ."; Check 'backend volume export'
docker run --rm -v aaromaley_vendor:/src:ro -v "${rel}:/out" alpine sh -c 'cd /src && tar czf /out/vendor.tgz .'; Check 'vendor volume export'

Write-Host '== settings'
Copy-Item custom\backend\.env (Join-Path $rel 'env.local')
(Select-String -Path storefront\.env.local -Pattern '^BAGISTO_STOREFRONT_KEY=').Line.Split('=', 2)[1] | Set-Content -NoNewline -Encoding ascii (Join-Path $rel 'storefront.key')
Copy-Item deploy\nginx-host\aaromaley.187.127.160.214.nip.io (Join-Path $rel 'nginx-site')
# New admin password for the server (the local one is not reused); applied, then deleted, by server-install.sh.
$chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'.ToCharArray()
$adminPass = -join (1..16 | ForEach-Object { $chars | Get-Random })
$adminPass | Set-Content -NoNewline -Encoding ascii (Join-Path $rel 'admin.pass')

Write-Host '== project files'
robocopy docker (Join-Path $stage 'docker') /E /XF *.crt /NFL /NDL /NJH /NJS | Out-Null
New-Item -ItemType Directory -Force (Join-Path $stage 'docker\certs') | Out-Null
robocopy deploy (Join-Path $stage 'deploy') /E /XF .env.compose /NFL /NDL /NJH /NJS | Out-Null
robocopy custom\backend (Join-Path $stage 'custom\backend') /E /XF .env .env.v25 .env.production *.log /XD node_modules /NFL /NDL /NJH /NJS | Out-Null
robocopy storefront (Join-Path $stage 'storefront') /E /XD node_modules .next /XF .env.local build.log *.log /NFL /NDL /NJH /NJS | Out-Null

Write-Host '== archive'
$tgz = Join-Path $Out 'release.tgz'
if (Test-Path $tgz) { Remove-Item $tgz }
tar.exe -czf $tgz -C $stage .; Check 'archive'
Get-Item $tgz | Select-Object Name, @{n = 'MB'; e = { [math]::Round($_.Length / 1MB, 1) } }
Write-Host "Server admin password (shown once): $adminPass"
