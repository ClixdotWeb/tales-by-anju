Add-Type -AssemblyName PresentationCore, WindowsBase
$inv = [Globalization.CultureInfo]::InvariantCulture
$src = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'build.ps1'))
$from = $src.IndexOf('function Get-TextPath'); $to = $src.IndexOf('# Marks are drawn')
Invoke-Expression $src.Substring($from, $to - $from)

$teal = '#0F5C63'; $coral = '#D5583B'; $mustard = '#EBA937'; $plum = '#6E2C4F'; $sage = '#7FA382'
$cream = '#FBF5EC'; $navy = '#14213D'

function Get-Colour($id, $bg, $base) {
  switch ($id) {
    'F' { # story bloom: pages opening like petals
      $petal = 'M200 300 C158 250 160 160 200 88 C240 160 242 250 200 300 Z'
      $out = ''
      foreach ($p in @(@(-66, $teal), @(66, $sage), @(-33, $plum), @(33, $mustard), @(0, $coral))) {
        $out += "<path transform=`"rotate($($p[0]) 200 300)`" d=`"$petal`" fill=`"$($p[1])`" stroke=`"$bg`" stroke-width=`"5`"/>"
      }
      $out + "<path fill=`"$base`" stroke=`"$bg`" stroke-width=`"5`" d=`"M200 306 C160 276 98 274 42 290 L42 322 C98 308 160 312 200 342 C240 312 302 308 358 322 L358 290 C302 274 240 276 200 306 Z`"/>"
    }
    'G' { # sunrise over an open book
      $out = ''
      foreach ($r in @(@(160, $plum), @(124, $coral), @(88, $mustard), @(50, $cream))) {
        $n = $r[0]
        $out += "<path fill=`"$($r[1])`" d=`"M$(200 - $n) 262 A$n $n 0 0 1 $(200 + $n) 262 Z`"/>"
      }
      $out + "<path fill=`"$teal`" stroke=`"$bg`" stroke-width=`"7`" d=`"M200 272 C160 238 96 234 30 252 L30 318 C96 302 160 308 200 346 C240 308 304 302 370 318 L370 252 C304 234 240 238 200 272 Z`"/><path stroke=`"$bg`" stroke-width=`"5`" d=`"M200 272 V346`"/>"
    }
    'H' { # a shelf of tales
      $out = ''
      foreach ($b in @(@(58, 50, 224, $teal), @(114, 44, 262, $coral), @(164, 60, 198, $mustard), @(230, 40, 240, $plum))) {
        $x, $w, $h, $c = $b; $y = 320 - $h
        $out += "<rect x=`"$x`" y=`"$y`" width=`"$w`" height=`"$h`" rx=`"6`" fill=`"$c`"/><path stroke=`"$cream`" stroke-width=`"5`" d=`"M$($x + 9) $($y + 24) h$($w - 18) M$($x + 9) $($y + 38) h$($w - 18) M$($x + 9) 292 h$($w - 18)`"/>"
      }
      $out + "<g transform=`"rotate(-17 330 320)`"><rect x=`"330`" y=`"110`" width=`"38`" height=`"210`" rx=`"6`" fill=`"$sage`"/><path stroke=`"$cream`" stroke-width=`"5`" d=`"M339 134 h20 M339 292 h20`"/></g><rect x=`"32`" y=`"326`" width=`"352`" height=`"12`" rx=`"6`" fill=`"$base`"/>"
    }
  }
}

$sheet = "<rect width=`"1440`" height=`"1100`" fill=`"#EFE4D3`"/>"
$x = 40
foreach ($id in 'F', 'G', 'H') {
  $y = 30
  foreach ($t in @(@('light', $cream, $navy, $coral), @('dark', $navy, $cream, $mustard))) {
    $n, $bg, $text, $acc = $t
    $body = (Get-Colour $id $bg $text) + (Get-TextPath 'Tales' 'Bodoni MT' 128 2 200 458 $text 'Bold') + (Get-TextPath 'BY ANJU' 'Bodoni MT' 30 12 200 497 $acc 'Bold')
    $svg = "<svg xmlns=`"http://www.w3.org/2000/svg`" width=`"400`" height=`"520`" viewBox=`"0 0 400 520`"><rect width=`"400`" height=`"520`" fill=`"$bg`"/>$body</svg>"
    [IO.File]::WriteAllText((Join-Path $PSScriptRoot "colour-$id-$n.svg"), $svg)
    $sheet += "<g transform=`"translate($x,$y)`"><rect width=`"400`" height=`"520`" rx=`"16`" fill=`"$bg`"/>$body</g>"
    $y += 540
  }
  $x += 480
}
$path = Join-Path $PSScriptRoot 'overview-colour.svg'
[IO.File]::WriteAllText($path, "<svg xmlns=`"http://www.w3.org/2000/svg`" width=`"1440`" height=`"1100`">$sheet</svg>")
$png = Join-Path $PSScriptRoot 'overview-colour.png'
$uri = ([Uri]$path).AbsoluteUri
Start-Process 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe' -Wait -ArgumentList "--headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --window-size=1440,1100 --screenshot=`"$png`" `"$uri`""
