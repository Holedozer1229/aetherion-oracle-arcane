Add-Type -AssemblyName System.Drawing

$srcPath = Join-Path $PSScriptRoot "..\public\brand\aetherion-logo.png"
$icoPath = Join-Path $PSScriptRoot "..\build\icon.ico"
$pubIcoPath = Join-Path $PSScriptRoot "..\public\favicon.ico"

Write-Host "Loading source image from: $srcPath"
$src = [System.Drawing.Bitmap]::FromFile($srcPath)
Write-Host "Loaded image: $($src.Width)x$($src.Height)"

# Sizes for high-quality Windows desktop icon
$sizes = @(16, 32, 48, 64, 128, 256)

$msList = [System.Collections.Generic.List[System.IO.MemoryStream]]::new()
$pngByteList = [System.Collections.Generic.List[byte[]]]::new()

foreach ($sz in $sizes) {
    $thumb = [System.Drawing.Bitmap]::new($sz, $sz, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($thumb)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.DrawImage($src, 0, 0, $sz, $sz)
    $g.Dispose()

    $ms = [System.IO.MemoryStream]::new()
    $thumb.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $bytes = $ms.ToArray()
    $pngByteList.Add($bytes)
    $ms.Dispose()
    $thumb.Dispose()
    Write-Host "Generated PNG frame for size: ${sz}x${sz} ($($bytes.Length) bytes)"
}

$src.Dispose()

# Build multi-resolution ICO file
$fs = [System.IO.FileStream]::new($icoPath, [System.IO.FileMode]::Create)
$bw = [System.IO.BinaryWriter]::new($fs)

# ICO Header
$bw.Write([uint16]0) # Reserved
$bw.Write([uint16]1) # Type (1=ICO)
$bw.Write([uint16]$sizes.Count) # Image count

$headerSize = 6 + (16 * $sizes.Count)
$currentOffset = $headerSize

# Directory entries
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $sz = $sizes[$i]
    $bytes = $pngByteList[$i]

    $w = if ($sz -eq 256) { 0 } else { $sz }
    $h = if ($sz -eq 256) { 0 } else { $sz }

    $bw.Write([byte]$w)
    $bw.Write([byte]$h)
    $bw.Write([byte]0) # Color palette
    $bw.Write([byte]0) # Reserved
    $bw.Write([uint16]1) # Color planes
    $bw.Write([uint16]32) # Bits per pixel
    $bw.Write([uint32]$bytes.Length) # Image data size
    $bw.Write([uint32]$currentOffset) # Offset

    $currentOffset += $bytes.Length
}

# Image data blocks
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $bw.Write($pngByteList[$i])
}

$bw.Flush()
$bw.Close()
$fs.Close()

Write-Host "Successfully generated master multi-resolution desktop icon at $icoPath ($currentOffset bytes)"

# Copy to public/favicon.ico as well
Copy-Item $icoPath $pubIcoPath -Force
Write-Host "Updated $pubIcoPath"
