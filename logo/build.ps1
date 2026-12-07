Add-Type -AssemblyName PresentationCore, WindowsBase
$inv = [Globalization.CultureInfo]::InvariantCulture
$ink = '#2B1B14'; $gold = '#C8963E'; $cream = '#FBF3EA'

# Text -> vector outline, centred on $cx, so the SVG needs no installed font
function Get-TextPath($text, $font, $size, $track, $cx, $baseline, $fill, $weight = 'Normal') {
  $tf = New-Object Windows.Media.Typeface((New-Object Windows.Media.FontFamily($font)), [Windows.FontStyles]::Normal, [Windows.FontWeights]::$weight, [Windows.FontStretches]::Normal)
  $glyphs = @(); $total = 0
  foreach ($c in $text.ToCharArray()) {
    $ft = New-Object Windows.Media.FormattedText([string]$c, $inv, [Windows.FlowDirection]::LeftToRight, $tf, $size, [Windows.Media.Brushes]::Black)
    $w = $ft.WidthIncludingTrailingWhitespace
    $glyphs += , @($ft, $w); $total += $w + $track
  }
  $total -= $track; $x = $cx - $total / 2; $d = ''
  foreach ($g in $glyphs) {
    $geo = $g[0].BuildGeometry((New-Object Windows.Point($x, ($baseline - $g[0].Baseline))))
    $d += $geo.GetFlattenedPathGeometry(0.02, [Windows.Media.ToleranceType]::Absolute).ToString($inv) -replace '^F1', ''
    $x += $g[1] + $track
  }
  "<path fill=`"$fill`" d=`"$d`"/>"
}

# Marks are drawn on a 400 x 330 canvas
function Get-Mark($id, $line, $accent, $bg) {
  $s = "fill=`"none`" stroke-linecap=`"round`" stroke-linejoin=`"round`""
  switch ($id) {
    'A' { @"
<g $s stroke="$line" stroke-width="7">
 <path d="M236 70 C250 92 254 106 251 120 Q256 134 267 147 Q269 154 255 155 Q253 161 257 165 Q253 169 255 172 Q249 175 250 180 C250 192 240 197 222 194 C220 208 222 218 228 228"/>
 <path d="M236 70 C215 40 164 38 138 70 C112 102 124 140 112 176 C102 206 80 220 66 246"/>
 <path d="M236 70 C226 100 200 112 188 136 C174 166 190 196 168 226"/>
 <path d="M138 70 C110 54 78 70 82 100 C85 122 104 130 120 122"/>
 <path d="M218 132 Q228 139 238 133"/>
</g>
<g $s stroke="$accent" stroke-width="7">
 <path d="M200 262 C164 236 112 232 66 246 L66 292 C112 278 164 282 200 308 C236 282 288 278 334 292 L334 246 C288 232 236 236 200 262 Z"/>
 <path d="M200 262 L200 308"/>
</g>
"@ }
    'B' { @"
<g $s stroke="$line" stroke-width="7">
 <path d="M120 190 C112 112 144 70 200 70 C256 70 288 112 280 190"/>
 <path d="M178 74 C164 50 176 28 200 28 C224 28 236 50 222 74"/>
 <path d="M200 98 C188 126 162 140 126 146"/>
 <path d="M200 98 C212 126 238 140 274 146"/>
 <path d="M154 166 Q166 176 178 166"/>
 <path d="M222 166 Q234 176 246 166"/>
</g>
<g stroke-linecap="round" stroke-linejoin="round">
 <path fill="$bg" stroke="$accent" stroke-width="7" d="M200 214 C170 188 122 182 76 192 L76 280 C122 270 170 276 200 302 C230 276 278 270 324 280 L324 192 C278 182 230 188 200 214 Z"/>
 <path fill="none" stroke="$accent" stroke-width="7" d="M200 214 L200 302"/>
</g>
"@ }
    'C' {
      $inner = (Get-Mark 'A' $line $accent $bg) -replace 'stroke-width="7"', 'stroke-width="10"'
      "<path fill=`"none`" stroke=`"$accent`" stroke-width=`"6`" d=`"M52 322 V158 C52 76 118 12 200 12 C282 12 348 76 348 158 V322 Z`"/><g transform=`"translate(60,61) scale(0.7)`">$inner</g>"
    }
  }
}

function Save-Svg($name, $w, $h, $body) {
  $svg = "<svg xmlns=`"http://www.w3.org/2000/svg`" width=`"$w`" height=`"$h`" viewBox=`"0 0 $w $h`">$body</svg>"
  [IO.File]::WriteAllText((Join-Path $PSScriptRoot "$name.svg"), $svg)
  $png = Join-Path $PSScriptRoot "$name.png"
  $uri = ([Uri](Join-Path $PSScriptRoot "$name.svg")).AbsoluteUri
  $edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
  Start-Process $edge -Wait -ArgumentList "--headless=new --disable-gpu --hide-scrollbars --default-background-color=00000000 --force-device-scale-factor=3 --window-size=$w,$h --screenshot=`"$png`" `"$uri`""
}

$sheet = "<rect width=`"1500`" height=`"1090`" fill=`"#F3E6D3`"/>"
$i = 0
foreach ($id in 'A', 'B', 'C') {
  foreach ($theme in @(@('light', $cream, $ink, $gold), @('dark', $ink, $cream, $gold))) {
    $n, $bg, $line, $acc = $theme
    $body = (Get-Mark $id $line $acc $bg) +
      (Get-TextPath 'TALES' 'Bodoni MT' 80 12 200 408 $line 'Bold') +
      (Get-TextPath 'BY ANJU' 'Bodoni MT' 30 11 200 452 $acc 'Bold')
    Save-Svg "concept-$id-$n" 400 500 "<rect width=`"400`" height=`"500`" fill=`"$bg`"/>$body"
    $y = if ($n -eq 'light') { 20 } else { 540 }
    $x = 60 + $i * 490
    $sheet += "<g transform=`"translate($x,$y)`"><rect width=`"400`" height=`"480`" rx=`"18`" fill=`"$bg`"/>$body</g>"
  }
  $sheet += "<g>" + (Get-TextPath "OPTION $id" 'Georgia' 18 4 (260 + $i * 490) 1062 $ink) + "</g>"
  $i++
}
Save-Svg 'overview' 1500 1090 $sheet
