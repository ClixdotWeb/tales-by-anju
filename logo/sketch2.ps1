param([string]$Source)
# reuse the C# line extractor and text helpers from final.ps1
$src = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'final.ps1'))
Add-Type -AssemblyName PresentationCore, WindowsBase
$inv = [Globalization.CultureInfo]::InvariantCulture
$a0 = $src.IndexOf('Add-Type @"'); $a1 = $src.IndexOf('$dec = [Windows')
Invoke-Expression $src.Substring($a0, $a1 - $a0).Replace("(205 - l) / 95.0", "(240 - l) / 85.0")
foreach ($fn in 'Get-Brush', 'Add-Text') {
  $s = $src.IndexOf("function $fn"); $e = if ($fn -eq 'Get-Brush') { $src.IndexOf("`n", $s) } else { $src.IndexOf('$bold = [Art]') }
  Invoke-Expression $src.Substring($s, $e - $s)
}
$dec = [Windows.Media.Imaging.BitmapDecoder]::Create([Uri]$Source, 'None', 'OnLoad')
$f = New-Object Windows.Media.Imaging.CroppedBitmap($dec.Frames[0], (New-Object Windows.Int32Rect(410, 395, 290, 400))); $w = $f.PixelWidth * 4; $h = $f.PixelHeight * 4
# upscale smoothly before extracting the lines
$dv = New-Object Windows.Media.DrawingVisual
[Windows.Media.RenderOptions]::SetBitmapScalingMode($dv, 'HighQuality')
$dc = $dv.RenderOpen(); $dc.DrawImage($f, (New-Object Windows.Rect(0, 0, $w, $h))); $dc.Close()
$rt = New-Object Windows.Media.Imaging.RenderTargetBitmap($w, $h, 96, 96, [Windows.Media.PixelFormats]::Pbgra32); $rt.Render($dv)
$px = New-Object byte[] ($w * $h * 4); $rt.CopyPixels($px, $w * 4, 0)
$a = [Art]::Bold([Art]::Alpha($px, $w, $h), $w, $h, 2.2)
foreach ($v in @(@('light', '#FBF3EA', '#2B1B14', '#B8862F'), @('dark', '#2B1B14', '#FBF3EA', '#D4A24C'))) {
  $name, $bg, $line, $accent = $v
  $c = [Windows.Media.ColorConverter]::ConvertFromString($line)
  $o = New-Object byte[] ($w * $h * 4)
  for ($i = 0; $i -lt $w * $h; $i++) { if ($a[$i]) { $j = $i * 4; $o[$j] = $c.B; $o[$j+1] = $c.G; $o[$j+2] = $c.R; $o[$j+3] = $a[$i] } }
  $mask = [Windows.Media.Imaging.BitmapSource]::Create($w, $h, 96, 96, [Windows.Media.PixelFormats]::Bgra32, $null, $o, $w * 4)
  $dv = New-Object Windows.Media.DrawingVisual
  [Windows.Media.RenderOptions]::SetBitmapScalingMode($dv, 'HighQuality')
  $dc = $dv.RenderOpen()
  $dc.DrawRectangle((Get-Brush $bg), $null, (New-Object Windows.Rect(0, 0, 1600, 1800)))
  # cropped drawing is centred near (145, 200)
  $s = 2.55
  $dc.DrawImage($mask, (New-Object Windows.Rect((800 - 144 * $s), (110 - 18 * $s), ($f.PixelWidth * $s), ($f.PixelHeight * $s))))
  Add-Text $dc 'TALES' 270 38 800 1175 $line
  Add-Text $dc 'BY ANJU' 100 38 800 1500 $accent
  $dc.Close()
  $rt = New-Object Windows.Media.Imaging.RenderTargetBitmap(1600, 1800, 96, 96, [Windows.Media.PixelFormats]::Pbgra32); $rt.Render($dv)
  $enc = New-Object Windows.Media.Imaging.PngBitmapEncoder
  $enc.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($rt))
  $fs = [IO.File]::Create((Join-Path $PSScriptRoot "sketch2-$name.png")); $enc.Save($fs); $fs.Close()
}
