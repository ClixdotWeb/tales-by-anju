Add-Type -AssemblyName PresentationCore, WindowsBase
$inv = [Globalization.CultureInfo]::InvariantCulture

$face = if (Test-Path 'C:\Windows\Fonts\COOPBL.TTF') { 'Cooper Black' } else { 'Arial Rounded MT Bold' }
"font: $face"

# open-book profile: dips at the spine (x = 400), swells over each page
function Get-Lift($x) { $t = [Math]::Min(1.0, [Math]::Abs($x - 400) / 330.0); [Math]::Sin([Math]::PI * (0.08 + 0.74 * $t)) - 0.25 }
function Get-Top($x) { 268 - 78 * (Get-Lift $x) }
function Get-Bottom($x) { 478 - 62 * (Get-Lift $x) }

function Get-Geometry($text, $size) {
  $tf = New-Object Windows.Media.Typeface((New-Object Windows.Media.FontFamily($face)), [Windows.FontStyles]::Normal, [Windows.FontWeights]::Normal, [Windows.FontStretches]::Normal)
  $ft = New-Object Windows.Media.FormattedText($text, $inv, [Windows.FlowDirection]::LeftToRight, $tf, $size, [Windows.Media.Brushes]::Black)
  $ft.BuildGeometry((New-Object Windows.Point(0, 0)))
}

# bend a word so each letter stretches between the two page curves
function Get-Warped($text, $x0, $x1) {
  $g = New-Object Windows.Media.GeometryGroup; $g.FillRule = 'Nonzero'; $at = 0.0
  foreach ($ch in $text.ToCharArray()) { $one = Get-Geometry "$ch" 200; $one.Transform = New-Object Windows.Media.TranslateTransform(($at - $one.Bounds.X), 0); $at += $one.Bounds.Width + 9; $g.Children.Add($one) }
  $b = $g.Bounds
  $flat = $g.GetFlattenedPathGeometry(0.05, [Windows.Media.ToleranceType]::Absolute)
  $d = New-Object Text.StringBuilder
  foreach ($fig in $flat.Figures) {
    $pts = New-Object Collections.Generic.List[Windows.Point]
    $pts.Add($fig.StartPoint)
    foreach ($seg in $fig.Segments) {
      if ($seg -is [Windows.Media.PolyLineSegment]) { foreach ($p in $seg.Points) { $pts.Add($p) } } else { $pts.Add($seg.Point) }
    }
    $pts.Add($fig.StartPoint)
    $cmd = 'M'
    for ($i = 1; $i -lt $pts.Count; $i++) {
      $a = $pts[$i - 1]; $c = $pts[$i]
      $n = [int][Math]::Max(1.0, [Math]::Ceiling([Math]::Abs($c.X - $a.X) / 2))
      for ($j = 0; $j -lt $n; $j++) {
        $px = $a.X + ($c.X - $a.X) * $j / $n; $py = $a.Y + ($c.Y - $a.Y) * $j / $n
        $x = $x0 + ($px - $b.X) / $b.Width * ($x1 - $x0)
        $v = ($py - $b.Y) / $b.Height
        $y = (Get-Top $x) + $v * ((Get-Bottom $x) - (Get-Top $x))
        [void]$d.AppendFormat($inv, '{0}{1:0.0},{2:0.0} ', $cmd, $x, $y); $cmd = 'L'
      }
    }
    [void]$d.Append('Z ')
  }
  'F1 ' + $d.ToString()
}

function Get-Plain($text, $size, $track, $cx, $top, $fill) {
  $widths = @(); $total = - $track
  foreach ($ch in $text.ToCharArray()) { $w = (Get-Geometry "$ch" $size).Bounds.Width; if ($ch -eq ' ') { $w = $size * 0.3 }; $widths += $w; $total += $w + $track }
  $x = $cx - $total / 2; $out = ''; $i = 0
  foreach ($ch in $text.ToCharArray()) {
    if ($ch -ne ' ') {
      $g = Get-Geometry "$ch" $size
      $d = $g.GetFlattenedPathGeometry(0.05, [Windows.Media.ToleranceType]::Absolute).ToString($inv) -replace '^F1', ''
      $out += "<path fill=`"$fill`" transform=`"translate($($x - $g.Bounds.X) $top)`" d=`"$d`"/>"
    }
    $x += $widths[$i] + $track; $i++
  }
  $out
}

# the cover: a thick band that follows the underside of the pages
function Get-Band($from, $to) {
  $upper = @(); $lower = @()
  for ($x = 62; $x -le 738; $x += 4) {
    $upper += '{0},{1:0.0}' -f $x, ((Get-Bottom $x) + $from)
    $lower = @('{0},{1:0.0}' -f $x, ((Get-Bottom $x) + $to)) + $lower
  }
  'M' + (($upper + $lower) -join ' L') + ' Z'
}

$word = (Get-Warped 'TALES' 70 730) -replace '^F1 ', ''
$cream = '#EFEBDD'; $navy = '#16324A'
$themes = @(
  @('sunny', $cream, '#EFA912', '#1D6B45', '#1D6B45'),
  @('coral', '#FBF3E7', '#DD5B3C', '#0F5C63', $navy),
  @('night', $navy, '#F2B63C', '#E4674A', '#FBF3E7')
)
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
function Save-Png($name, $w, $h, $body) {
  $path = Join-Path $PSScriptRoot "$name.svg"
  [IO.File]::WriteAllText($path, "<svg xmlns=`"http://www.w3.org/2000/svg`" width=`"$w`" height=`"$h`" viewBox=`"0 0 $w $h`">$body</svg>")
  $png = Join-Path $PSScriptRoot "$name.png"; $uri = ([Uri]$path).AbsoluteUri
  Start-Process $edge -Wait -ArgumentList "--headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --window-size=$w,$h --screenshot=`"$png`" `"$uri`""
}
foreach ($t in $themes) {
  $n, $bg, $main, $second, $text = $t
  $body = "<rect width=`"800`" height=`"800`" fill=`"$bg`"/>" +
    "<path fill=`"$main`" stroke=`"$main`" stroke-width=`"3`" stroke-linejoin=`"round`" fill-rule=`"nonzero`" d=`"$word`"/>" +
    "<path fill=`"$main`" stroke=`"$main`" stroke-width=`"10`" stroke-linejoin=`"round`" d=`"$(Get-Band 22 52)`"/>" +
    "<path fill=`"$second`" stroke=`"$second`" stroke-width=`"10`" stroke-linejoin=`"round`" d=`"$(Get-Band 72 90)`"/>" +
    # a small open book on top, standing in for the leaf
    "<path fill=`"$second`" d=`"M394 214 C358 178 308 166 250 182 L232 104 C294 86 356 100 394 140 Z`"/>" +
    "<path fill=`"$second`" d=`"M406 214 C442 178 492 166 550 182 L568 104 C506 86 444 100 406 140 Z`"/>" +
    "<path fill=`"none`" stroke=`"$bg`" stroke-width=`"6`" stroke-linecap=`"round`" d=`"M266 122 C302 115 340 122 368 140 M272 148 C306 142 340 149 370 168 M534 122 C498 115 460 122 432 140 M528 148 C494 142 460 149 430 168`"/>" +
    (Get-Plain 'BY ANJU' 62 12 400 612 $text)
  Save-Png "lettering-$n" 800 800 $body
}
