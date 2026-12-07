param([string]$Source)
Add-Type -AssemblyName PresentationCore, WindowsBase
$inv = [Globalization.CultureInfo]::InvariantCulture

Add-Type @"
using System; using System.Collections.Generic;
public static class Art {
  // darkness -> alpha, with paper specks removed (small or faint blobs)
  public static byte[] Alpha(byte[] p, int w, int h) {
    var a = new byte[w*h];
    for (int i = 0; i < w*h; i++) {
      double l = 0.114*p[i*4] + 0.587*p[i*4+1] + 0.299*p[i*4+2];
      a[i] = (byte)(Math.Max(0, Math.Min(1, (205 - l) / 95.0)) * 255);
    }
    var keep = new bool[w*h]; var seen = new bool[w*h];
    for (int s = 0; s < w*h; s++) {
      if (seen[s] || a[s] < 40) continue;
      var q = new List<int>{s}; seen[s] = true; int max = 0;
      for (int k = 0; k < q.Count; k++) {
        int c = q[k]; max = Math.Max(max, a[c]);
        for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
          int x = c % w + dx, y = c / w + dy;
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          int n = y*w + x;
          if (!seen[n] && a[n] >= 40) { seen[n] = true; q.Add(n); }
        }
      }
      if (q.Count > 60 && max > 180) foreach (var c in q) keep[c] = true;
    }
    for (int i = 0; i < w*h; i++) if (!keep[i]) a[i] = 0;
    return a;
  }
  // thicken lines by r pixels so they survive at small sizes
  public static byte[] Bold(byte[] a, int w, int h, double r) {
    var o = new byte[w*h]; int n = (int)Math.Ceiling(r);
    for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
      int v = a[y*w+x]; if (v == 0) continue;
      for (int dy = -n; dy <= n; dy++) for (int dx = -n; dx <= n; dx++) {
        double f = Math.Max(0, Math.Min(1, r + 0.5 - Math.Sqrt(dx*dx + dy*dy)));
        int X = x+dx, Y = y+dy; if (f == 0 || X < 0 || Y < 0 || X >= w || Y >= h) continue;
        byte t = (byte)(v*f); if (t > o[Y*w+X]) o[Y*w+X] = t;
      }
    }
    return o;
  }
}
"@

$dec = [Windows.Media.Imaging.BitmapDecoder]::Create([Uri]$Source, 'None', 'OnLoad')
$bmp = New-Object Windows.Media.Imaging.FormatConvertedBitmap($dec.Frames[0], [Windows.Media.PixelFormats]::Bgra32, $null, 0)
$w = $bmp.PixelWidth; $h = $bmp.PixelHeight
$px = New-Object byte[] ($w * $h * 4); $bmp.CopyPixels($px, $w * 4, 0)
$a = [Art]::Alpha($px, $w, $h)
$k = $w / 1200.0

# remove steam and cup: everything above the top book, plus the cup base dipping into it
function Clear-Box($x0, $y0, $x1, $y1) {
  for ($y = [int]($y0 * $k); $y -lt [int]($y1 * $k); $y++) { [Array]::Clear($a, $y * $w + [int]($x0 * $k), [int](($x1 - $x0) * $k)) }
}
Clear-Box 0 0 1200 636
Clear-Box 497 636 675 666

# redraw the stretch of the top book edge that was hidden behind the cup
for ($x = [int](494 * $k); $x -le [int](678 * $k); $x++) {
  $mid = (643.4 - ($x / $k - 494) / 184 * 1.4) * $k
  for ($y = [int]($mid - 4); $y -le [int]($mid + 4); $y++) {
    $f = [Math]::Max(0, [Math]::Min(1, 1.8 * $k + 0.5 - [Math]::Abs($y - $mid)))
    if ($f * 255 -gt $a[$y * $w + $x]) { $a[$y * $w + $x] = [byte]($f * 255) }
  }
}

function New-Mask($alpha, $hex) {
  $c = [Windows.Media.ColorConverter]::ConvertFromString($hex)
  $o = New-Object byte[] ($w * $h * 4)
  for ($i = 0; $i -lt $w * $h; $i++) {
    if ($alpha[$i]) { $j = $i * 4; $o[$j] = $c.B; $o[$j + 1] = $c.G; $o[$j + 2] = $c.R; $o[$j + 3] = $alpha[$i] }
  }
  [Windows.Media.Imaging.BitmapSource]::Create($w, $h, 96, 96, [Windows.Media.PixelFormats]::Bgra32, $null, $o, $w * 4)
}
function Get-Brush($hex) { New-Object Windows.Media.SolidColorBrush([Windows.Media.ColorConverter]::ConvertFromString($hex)) }

function Add-Text($dc, $text, $size, $track, $cx, $top, $hex) {
  $tf = New-Object Windows.Media.Typeface((New-Object Windows.Media.FontFamily('Bodoni MT')), [Windows.FontStyles]::Normal, [Windows.FontWeights]::Bold, [Windows.FontStretches]::Normal)
  $list = @(); $total = - $track
  foreach ($ch in $text.ToCharArray()) {
    $ft = New-Object Windows.Media.FormattedText([string]$ch, $inv, [Windows.FlowDirection]::LeftToRight, $tf, $size, (Get-Brush $hex))
    $list += $ft; $total += $ft.WidthIncludingTrailingWhitespace + $track
  }
  $x = $cx - $total / 2
  foreach ($ft in $list) { $dc.DrawText($ft, (New-Object Windows.Point($x, $top))); $x += $ft.WidthIncludingTrailingWhitespace + $track }
}

$bold = [Art]::Bold($a, $w, $h, 1.6 * $k)
foreach ($v in @(@('light', '#F5EBDD', '#4A2E1E', '#A87B34'), @('dark', '#2B1B14', '#F5EBDD', '#D4A24C'), @('transparent', $null, '#4A2E1E', '#A87B34'))) {
  $name, $bg, $line, $accent = $v
  $dv = New-Object Windows.Media.DrawingVisual; $dc = $dv.RenderOpen()
  if ($bg) { $dc.DrawRectangle((Get-Brush $bg), $null, (New-Object Windows.Rect(0, 0, 1600, 2000))) }
  # source art spans about x 190-990, y 636-1645 in 1200-wide units
  $s = 1.3
  $dc.DrawImage((New-Mask $bold $line), (New-Object Windows.Rect((800 - 590 * $s), (110 - 636 * $s), (1200 * $s), ($h / $k * $s))))
  Add-Text $dc 'TALES' 270 38 800 1450 $line
  Add-Text $dc 'BY ANJU' 100 38 800 1765 $accent
  $dc.Close()
  $rt = New-Object Windows.Media.Imaging.RenderTargetBitmap(1600, 2000, 96, 96, [Windows.Media.PixelFormats]::Pbgra32)
  $rt.Render($dv)
  $enc = New-Object Windows.Media.Imaging.PngBitmapEncoder
  $enc.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($rt))
  $fs = [IO.File]::Create((Join-Path $PSScriptRoot "tales-by-anju-$name.png")); $enc.Save($fs); $fs.Close()
}

function Save-Visual($name, $cw, $ch, [scriptblock]$draw) {
  $dv = New-Object Windows.Media.DrawingVisual
  [Windows.Media.RenderOptions]::SetBitmapScalingMode($dv, 'HighQuality')
  $dc = $dv.RenderOpen(); & $draw $dc; $dc.Close()
  $rt = New-Object Windows.Media.Imaging.RenderTargetBitmap($cw, $ch, 96, 96, [Windows.Media.PixelFormats]::Pbgra32)
  $rt.Render($dv)
  $enc = New-Object Windows.Media.Imaging.PngBitmapEncoder
  $enc.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($rt))
  $fs = [IO.File]::Create((Join-Path $PSScriptRoot "$name.png")); $enc.Save($fs); $fs.Close()
}
# place the art so that source point (sx, sy) lands on (cx, cy) at scale s
function Add-Art($dc, $img, $s, $sx, $sy, $cx, $cy) {
  $dc.DrawImage($img, (New-Object Windows.Rect(($cx - $sx * $s), ($cy - $sy * $s), (1200 * $s), ($h / $k * $s))))
}

$heavy = [Art]::Bold($a, $w, $h, 2.6 * $k)

# website header, transparent
foreach ($v in @(@('header-for-light-bg', '#4A2E1E', '#A87B34'), @('header-for-dark-bg', '#F5EBDD', '#D4A24C'))) {
  $name, $line, $accent = $v
  $img = New-Mask $heavy $line
  Save-Visual $name 1750 640 { param($dc)
    Add-Art $dc $img 0.58 590 1140 320 320
    Add-Text $dc 'TALES' 250 30 1160 105 $line
    Add-Text $dc 'BY ANJU' 92 34 1160 405 $accent
  }
}

# profile picture, safe inside a circular crop
$img = New-Mask $heavy '#F5EBDD'
Save-Visual 'profile-picture' 1080 1080 { param($dc)
  $dc.DrawRectangle((Get-Brush '#2B1B14'), $null, (New-Object Windows.Rect(0, 0, 1080, 1080)))
  Add-Art $dc $img 0.52 590 1140 540 408
  Add-Text $dc 'TALES' 120 16 540 695 '#F5EBDD'
  Add-Text $dc 'BY ANJU' 46 17 540 845 '#D4A24C'
}

