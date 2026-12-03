# Script Packaging OTA Bundle untuk Ionic & Capacitor (POSIX Forward-Slash ZIP, Pure ASCII)
param (
    [string]$Version = ""
)

$ErrorActionPreference = "Stop"

if (-not $Version) {
    $packageJson = Get-Content -Raw "package.json" | ConvertFrom-Json
    $baseVer = $packageJson.version
    $timestamp = Get-Date -Format "yyyyMMdd.HHmm"
    $Version = "$baseVer-$timestamp"
}

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "[OTA] Memulai Packaging Bundle OTA v$Version" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

# 1. Pastikan build web ada
if (-not (Test-Path "www/index.html")) {
    Write-Host "[WARN] Folder 'www' belum dibuild. Menjalankan 'npm run build'..." -ForegroundColor Yellow
    npm run build
}

# 2. Buat folder output
$outputDir = "dist-ota"
if (-not (Test-Path $outputDir)) {
    New-Item -ItemType Directory -Path $outputDir -Force | Out-Null
}

$zipFileName = "bundle-$Version.zip"
$zipFilePath = Join-Path $outputDir $zipFileName
$zipFullPath = Join-Path (Get-Location).Path $zipFilePath

if (Test-Path $zipFullPath) {
    Remove-Item $zipFullPath -Force
}

# 3. Zip seluruh file di dalam folder www dengan separator '/' (POSIX) agar kompatibel dengan Android/iOS CapgoUpdater
Write-Host "[ZIP] Mengompres berkas dari folder www ke $zipFilePath (POSIX paths)..." -ForegroundColor Green

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$wwwFullPath = (Resolve-Path "www").Path
$allFiles = Get-ChildItem -Path $wwwFullPath -Recurse -File

$fileStream = [System.IO.File]::Open($zipFullPath, [System.IO.FileMode]::Create)
try {
    $archive = New-Object System.IO.Compression.ZipArchive($fileStream, [System.IO.Compression.ZipArchiveMode]::Create, $false)
    try {
        foreach ($file in $allFiles) {
            if ($file.Extension -eq ".map") {
                continue
            }
            $relPath = $file.FullName.Substring($wwwFullPath.Length).TrimStart('\', '/')
            $entryName = $relPath.Replace('\', '/')
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $archive,
                $file.FullName,
                $entryName,
                [System.IO.Compression.CompressionLevel]::Optimal
            ) | Out-Null
        }
    }
    finally {
        $archive.Dispose()
    }
}
finally {
    $fileStream.Dispose()
}

# Validasi tidak ada backslash di dalam entry zip
$verifyZip = [System.IO.Compression.ZipFile]::OpenRead($zipFullPath)
try {
    $badEntries = @($verifyZip.Entries | Where-Object { $_.FullName -like "*\*" })
    if ($badEntries.Count -gt 0) {
        Write-Host "[ERR] Ditemukan $($badEntries.Count) entry dengan path Windows backslash di dalam zip!" -ForegroundColor Red
        exit 1
    }
}
finally {
    $verifyZip.Dispose()
}

$zipSize = (Get-Item $zipFullPath).Length / 1MB
$checksum = (Get-FileHash -Path $zipFullPath -Algorithm SHA256).Hash

Write-Host ""
Write-Host "[OK] BUNDLE OTA BERHASIL DIBUAT (POSIX ZIP VERIFIED)!" -ForegroundColor Green
Write-Host "     Nama File : $zipFileName"
Write-Host "     Ukuran    : $([math]::Round($zipSize, 2)) MB"
Write-Host "     SHA-256   : $checksum"
Write-Host "     Lokasi    : $zipFilePath"
Write-Host ""
Write-Host "[PUBLISH] Cara mempublikasikan ke backend:" -ForegroundColor Cyan
Write-Host "   php artisan app:publish-ota $Version --zip=`"$zipFilePath`" --notes=`"Pembaruan fitur v$Version`"" -ForegroundColor White
Write-Host "==========================================" -ForegroundColor Cyan
