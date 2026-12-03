# Automated 1-Command OTA Build, Pack & Publish Script (Windows PowerShell 5.1, Pure ASCII)
param (
    [ValidateSet("staging", "prod")]
    [string]$Target = "staging",
    [string]$Notes = "",
    [string]$Version = "",
    [switch]$SkipBuild,
    [switch]$ForceNative,
    [string]$MinNative = "1.0.0"
)

$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
Push-Location $repoRoot

try {
    # 1. Load local credentials from .env.ota
    $envOtaPath = Join-Path $repoRoot ".env.ota"
    if (-not (Test-Path $envOtaPath)) {
        Write-Host "[ERR] File konfigurasi '.env.ota' tidak ditemukan di: $envOtaPath" -ForegroundColor Red
        Write-Host "      Salin '.env.ota.example' menjadi '.env.ota' lalu isi OTA_STAGING_SECRET & OTA_PROD_SECRET." -ForegroundColor Yellow
        exit 1
    }

    $envMap = @{}
    foreach ($rawLine in Get-Content -Path $envOtaPath) {
        $line = $rawLine.Trim()
        if (-not $line -or $line.StartsWith("#")) {
            continue
        }
        $eqIdx = $line.IndexOf("=")
        if ($eqIdx -lt 1) {
            continue
        }
        $key = $line.Substring(0, $eqIdx).Trim()
        $val = $line.Substring($eqIdx + 1).Trim()
        if (($val.StartsWith('"') -and $val.EndsWith('"')) -or ($val.StartsWith("'") -and $val.EndsWith("'"))) {
            if ($val.Length -ge 2) {
                $val = $val.Substring(1, $val.Length - 2)
            }
        }
        $envMap[$key] = $val
    }

    # 2. Lock Angular configuration & server URL strictly by target
    if ($Target -eq "prod") {
        $baseUrl = if ($envMap.ContainsKey("OTA_PROD_URL") -and $envMap["OTA_PROD_URL"]) { $envMap["OTA_PROD_URL"] } else { "https://attendance.eskristalkarawang.com" }
        $secret = if ($envMap.ContainsKey("OTA_PROD_SECRET")) { $envMap["OTA_PROD_SECRET"] } else { "" }
        $ngConfig = "production"
    } else {
        $baseUrl = if ($envMap.ContainsKey("OTA_STAGING_URL") -and $envMap["OTA_STAGING_URL"]) { $envMap["OTA_STAGING_URL"] } else { "https://staging.resdigaza.my.id" }
        $secret = if ($envMap.ContainsKey("OTA_STAGING_SECRET")) { $envMap["OTA_STAGING_SECRET"] } else { "" }
        $ngConfig = "development"
    }

    $baseUrl = $baseUrl.TrimEnd("/")

    if (-not $secret -or $secret.StartsWith("ISI_SECRET_")) {
        Write-Host "[ERR] Secret OTA untuk target '$Target' belum diisi di .env.ota." -ForegroundColor Red
        exit 1
    }

    # 3. Resolve version & release notes
    if (-not $Version) {
        $packageJson = Get-Content -Raw (Join-Path $repoRoot "package.json") | ConvertFrom-Json
        $Version = [string]$packageJson.version
    }
    $Version = $Version.Trim()
    if (-not $Version) {
        Write-Host "[ERR] Versi aplikasi tidak ditemukan." -ForegroundColor Red
        exit 1
    }

    if (-not $Notes) {
        $Notes = "Pembaruan aplikasi v$Version ($Target)"
    }

    Write-Host "==========================================" -ForegroundColor Cyan
    Write-Host "[OTA] Target  : $Target ($baseUrl)" -ForegroundColor Cyan
    Write-Host "[OTA] Config  : $ngConfig" -ForegroundColor Cyan
    Write-Host "[OTA] Version : $Version" -ForegroundColor Cyan
    Write-Host "[OTA] Mode    : $(if ($ForceNative) { 'FORCE NATIVE' } else { 'LIVE WEB OTA' })" -ForegroundColor Cyan
    Write-Host "==========================================" -ForegroundColor Cyan

    $zipFilePath = Join-Path $repoRoot "dist-ota\bundle-$Version.zip"
    $localChecksum = ""

    # 4. Build & Pack Bundle (unless ForceNative)
    if (-not $ForceNative) {
        if (-not $SkipBuild) {
            Write-Host "[BUILD] Menjalankan npm run build -- --configuration $ngConfig ..." -ForegroundColor Yellow
            & npm run build -- --configuration $ngConfig
            if ($LASTEXITCODE -ne 0) {
                Write-Host "[ERR] Build Angular gagal (exit code: $LASTEXITCODE)." -ForegroundColor Red
                exit 1
            }
        } else {
            Write-Host "[BUILD] SkipBuild aktif; menggunakan folder www/ yang sudah ada." -ForegroundColor Yellow
        }

        Write-Host "[PACK] Membuat bundle zip v$Version..." -ForegroundColor Yellow
        & powershell -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "pack-ota.ps1") -Version $Version
        if ($LASTEXITCODE -ne 0) {
            Write-Host "[ERR] Packaging bundle OTA gagal." -ForegroundColor Red
            exit 1
        }

        if (-not (Test-Path $zipFilePath)) {
            Write-Host "[ERR] File bundle tidak ditemukan: $zipFilePath" -ForegroundColor Red
            exit 1
        }

        $localChecksum = (Get-FileHash -Path $zipFilePath -Algorithm SHA256).Hash.ToLowerInvariant()
        Write-Host "[HASH] Local SHA-256: $localChecksum" -ForegroundColor Gray
    }

    # 5. Upload & Publish via HTTPS POST
    $publishUrl = "$baseUrl/api/v1/app/publish-ota"
    Write-Host "[UPLOAD] Mengunggah & mempublikasikan ke $publishUrl ..." -ForegroundColor Yellow

    $forceNativeStr = if ($ForceNative) { "1" } else { "0" }
    $curlArgs = @(
        "-sS",
        "-X", "POST",
        $publishUrl,
        "-H", "Accept: application/json",
        "-H", "X-Ota-Secret: $secret",
        "-F", "version=$Version",
        "-F", "notes=$Notes",
        "-F", "min_native=$MinNative",
        "-F", "force_native=$forceNativeStr"
    )

    if (-not $ForceNative) {
        $curlArgs += @("-F", "bundle=@$zipFilePath;type=application/zip")
    }

    $curlArgs += @("-w", "`n%{http_code}")

    $rawOutput = & curl.exe @curlArgs
    $curlExit = $LASTEXITCODE
    if ($curlExit -ne 0) {
        Write-Host "[ERR] Koneksi ke server gagal saat upload OTA (curl exit code: $curlExit)." -ForegroundColor Red
        exit 1
    }

    $lines = @($rawOutput)
    $httpCode = ($lines[-1]).Trim()
    $bodyText = if ($lines.Count -gt 1) { ($lines[0..($lines.Count - 2)] -join "`n").Trim() } else { "" }

    if ($httpCode -ne "200") {
        Write-Host "[ERR] Server mengembalikan HTTP $httpCode." -ForegroundColor Red
        if ($bodyText) {
            Write-Host $bodyText -ForegroundColor Red
        }
        exit 1
    }

    $respJson = $null
    try {
        $respJson = $bodyText | ConvertFrom-Json
    } catch {
        Write-Host "[ERR] Respons server bukan JSON valid: $bodyText" -ForegroundColor Red
        exit 1
    }

    if (-not $respJson.success) {
        Write-Host "[ERR] Publikasi gagal: $($respJson.message)" -ForegroundColor Red
        exit 1
    }

    if (-not $ForceNative) {
        $serverChecksum = ([string]$respJson.data.checksum).ToLowerInvariant()
        if ($serverChecksum -ne $localChecksum) {
            Write-Host "[ERR] Checksum server ($serverChecksum) tidak cocok dengan lokal ($localChecksum)." -ForegroundColor Red
            exit 1
        }
    }

    # 6. Live check-update verification
    Write-Host "[VERIFY] Memeriksa endpoint check-update..." -ForegroundColor Yellow
    $checkUrl = "$baseUrl/api/v1/app/check-update?current_version=0.0.0"
    $checkRaw = & curl.exe -sS $checkUrl
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[ERR] Gagal memverifikasi endpoint check-update." -ForegroundColor Red
        exit 1
    }

    $checkJson = $checkRaw | ConvertFrom-Json
    if (-not $checkJson.success -or ([string]$checkJson.data.version -ne $Version)) {
        Write-Host "[ERR] Verifikasi live gagal. Versi di check-update: $($checkJson.data.version) (seharusnya $Version)." -ForegroundColor Red
        exit 1
    }

    Write-Host ""
    Write-Host "[OK] OTA PUBLISHED & VERIFIED LIVE!" -ForegroundColor Green
    Write-Host "     Target       : $Target ($baseUrl)"
    Write-Host "     Version      : $($respJson.data.version)"
    Write-Host "     Notes        : $($respJson.data.release_notes)"
    if ($respJson.data.checksum) {
        Write-Host "     SHA-256      : $($respJson.data.checksum)"
    }
    if ($respJson.data.download_url) {
        Write-Host "     Download URL : $($respJson.data.download_url)"
    }
    Write-Host "     Published At : $($respJson.data.published_at)"
    Write-Host "==========================================" -ForegroundColor Cyan
}
finally {
    Pop-Location
}
