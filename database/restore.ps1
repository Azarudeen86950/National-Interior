# Restores a backup made by backup.ps1 into the national_interior database (replaces existing data).
# Usage (PowerShell):  .\database\restore.ps1 -File .\database\backups\national_interior_20261104_1200.backup
param(
    [Parameter(Mandatory = $true)][string]$File,
    [string]$PgBin = "C:\Program Files\PostgreSQL\17\bin",
    [string]$User = "postgres",
    [string]$Db = "national_interior"
)
& "$PgBin\pg_restore.exe" -U $User -h localhost -d $Db --clean --if-exists --no-owner $File
if ($LASTEXITCODE -eq 0) { Write-Host "Restored $File into $Db" } else { Write-Error "Restore finished with errors" }
