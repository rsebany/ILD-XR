<#
.SYNOPSIS
    Capture headset metadata, a still and a screen recording from a USB-connected
    Meta Quest, for the ILD-XR manuscript supplement.

.DESCRIPTION
    Requires `adb` on PATH and USB debugging enabled on the headset. The script
    never edits the manuscript; it only writes capture files and a metadata log.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File ILD-XR/scripts/xr_capture_quest.ps1
    powershell -ExecutionPolicy Bypass -File ILD-XR/scripts/xr_capture_quest.ps1 -Seconds 90
#>
param(
    [string]$OutDir = "G:\Research\2026\ILDs_study\mdpi_submission\supplementary",
    [int]$Seconds = 60
)

$ErrorActionPreference = "Stop"

function Write-Log {
    param([string]$Text, [string]$Path)
    Write-Host $Text
    Add-Content -Path $Path -Value $Text -Encoding UTF8
}

if (-not (Get-Command adb -ErrorAction SilentlyContinue)) {
    Write-Error "adb was not found on PATH. Install Android platform-tools and retry."
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$logPath = Join-Path $OutDir "capture_$stamp.txt"
$stillPath = Join-Path $OutDir "xr_$stamp.png"
$rawPath = Join-Path $OutDir "xr_$stamp.mp4"

Write-Log "ILD-XR headset capture" $logPath
Write-Log ("timestamp: " + (Get-Date -Format o)) $logPath
Write-Log ("output dir: " + $OutDir) $logPath

$devices = (& adb devices -l) -join "`n"
Write-Log "`n[adb devices]`n$devices" $logPath
if ($devices -notmatch "\sdevice\s") {
    Write-Error "No authorised device. Accept the USB-debugging prompt in the headset."
}

$props = [ordered]@{
    "ro.product.model"        = (& adb shell getprop ro.product.model)
    "ro.product.manufacturer" = (& adb shell getprop ro.product.manufacturer)
    "ro.build.version.release" = (& adb shell getprop ro.build.version.release)
    "ro.build.display.id"     = (& adb shell getprop ro.build.display.id)
}
foreach ($key in $props.Keys) {
    Write-Log ("{0}: {1}" -f $key, ($props[$key] -join " ").Trim()) $logPath
}

# Browser build on Quest. The package name differs on some Pico devices.
$browser = (& adb shell dumpsys package com.oculus.browser 2>$null) -join "`n"
$version = ($browser | Select-String -Pattern "versionName=(\S+)" -AllMatches).Matches |
    ForEach-Object { $_.Groups[1].Value } | Select-Object -First 1
Write-Log ("browser versionName: " + ($(if ($version) { $version } else { "not reported" }))) $logPath

$size = (& adb shell wm size) -join " "
Write-Log ("display: " + $size.Trim()) $logPath

Write-Log "`n[recording ${Seconds}s to device]" $logPath
& adb shell screenrecord --time-limit $Seconds /sdcard/ildxr_capture.mp4
if ($LASTEXITCODE -ne 0) {
    Write-Warning "screenrecord failed; fall back to the headset's built-in capture."
} else {
    & adb pull /sdcard/ildxr_capture.mp4 $rawPath
    & adb shell rm /sdcard/ildxr_capture.mp4
    Write-Log ("raw clip: " + $rawPath) $logPath
}

& adb exec-out screencap -p > $stillPath
if ((Test-Path $stillPath) -and ((Get-Item $stillPath).Length -gt 0)) {
    Write-Log ("still: " + $stillPath) $logPath
} else {
    Write-Warning "screencap produced no data."
}

foreach ($file in @($rawPath, $stillPath)) {
    if (Test-Path $file) {
        $hash = (Get-FileHash -Algorithm SHA256 -Path $file).Hash.ToLower()
        Write-Log ("sha256 {0}  {1}" -f $hash, (Split-Path $file -Leaf)) $logPath
    }
}

Write-Log "`nNext: complete CAPTURE_LOG.md and encode Video_S1 as H.264 MP4." $logPath
Write-Host "`nWrote $logPath"
