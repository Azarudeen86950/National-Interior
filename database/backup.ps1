# Backs up the national_interior database to database\backups\national_interior_<date>.backup
# Usage (PowerShell):  .\database\backup.ps1
param(
    [string]$PgBin = "C:\Program Files\PostgreSQL\17\bin",
    [string]$User = "postgres",
    [string]$Db = "national_interior"
)
$dir = Join-Path $PSScriptRoot "backups"
New-Item -ItemType Directory -Force $dir | Out-Null
$file = Join-Path $dir ("{0}_{1}.backup" -f $Db, (Get-Date -Format "yyyyMMdd_HHmm"))
& "$PgBin\pg_dump.exe" -U $User -h localhost -F c -f $file $Db
if ($LASTEXITCODE -eq 0) { Write-Host "Backup written to $file" } else { Write-Error "Backup failed" }
