$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$frontendDir = Join-Path $root "frontend"
$backendApiDir = Join-Path $root "backend\public_html_api"
$outDir = Join-Path $root "dist_hostinger"
$pubOut = Join-Path $outDir "public_html"
$cfgOut = Join-Path $outDir "aakaaram_config"
$dbOut = Join-Path $outDir "database"
$uploadsOut = Join-Path $outDir "aakaaram_uploads"
$zipPath = Join-Path $root "aakaaram-studio-website.zip"

Write-Host "1. Building React + Vite frontend..."
$env:PATH = "C:\Program Files\nodejs;$env:PATH"
Push-Location $frontendDir
& "C:\Program Files\nodejs\npm.cmd" run build
Pop-Location

Write-Host "2. Assembling Hostinger package at $outDir ..."
if (Test-Path $outDir) { Remove-Item -Recurse -Force $outDir }
New-Item -ItemType Directory -Force -Path $pubOut | Out-Null
New-Item -ItemType Directory -Force -Path $cfgOut | Out-Null
New-Item -ItemType Directory -Force -Path $dbOut | Out-Null
New-Item -ItemType Directory -Force -Path $uploadsOut | Out-Null

# Copy built frontend static assets
Copy-Item -Recurse -Force (Join-Path $frontendDir "dist\*") $pubOut
Copy-Item -Force (Join-Path $root "deploy\root.htaccess") (Join-Path $pubOut ".htaccess")

# Copy PHP REST API to public_html/api (excluding local dev router)
$apiOut = Join-Path $pubOut "api"
Copy-Item -Recurse -Force $backendApiDir $apiOut
$localRouter = Join-Path $apiOut "router_local.php"
if (Test-Path $localRouter) { Remove-Item -Force $localRouter }

# Copy secrets template & upload guard outside public_html
Copy-Item -Force (Join-Path $root "backend\config_outside_public\secrets.example.php") (Join-Path $cfgOut "secrets.php")
Copy-Item -Force (Join-Path $root "deploy\uploads.htaccess") (Join-Path $uploadsOut ".htaccess")

# Copy database schema, seed, installer & deployment guide
Copy-Item -Force (Join-Path $root "backend\database\schema.sql") (Join-Path $dbOut "schema.sql")
Copy-Item -Force (Join-Path $root "backend\database\seed.sql") (Join-Path $dbOut "seed.sql")
Copy-Item -Force (Join-Path $root "backend\database\install.php") (Join-Path $dbOut "install.php")
Copy-Item -Force (Join-Path $root "deploy\HOSTINGER_DEPLOYMENT_GUIDE.md") (Join-Path $outDir "HOSTINGER_DEPLOYMENT_GUIDE.md")

Write-Host "3. Creating shareable ZIP archive at $zipPath ..."
if (Test-Path $zipPath) { Remove-Item -Force $zipPath }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($outDir, $zipPath, [System.IO.Compression.CompressionLevel]::Optimal, $false)

Write-Host "Done! Hostinger bundle & shareable archive ready: $zipPath"
