Add-Type -AssemblyName PresentationCore, WindowsBase
$inv = [Globalization.CultureInfo]::InvariantCulture
$src = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'build.ps1'))
$from = $src.IndexOf('function Get-TextPath'); $to = $src.IndexOf('# Marks are drawn')
Invoke-Expression $src.Substring($from, $to - $from)

# canvas 800 x 800; a colour block with book-world line icons, some breaking its edges
function Get-Block($block, $line, $bg) { @"
<rect x="200" y="110" width="400" height="400" rx="10" fill="$block"/>
<g fill="none" stroke="$line" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
 <!-- open book, the centrepiece -->
 <path fill="$bg" d="M400 358 C366 330 314 326 268 340 L268 440 C314 426 366 432 400 460 C434 432 486 426 532 440 L532 340 C486 326 434 330 400 358 Z"/>
 <path d="M400 358 V460 M268 440 L252 446 V356 L268 352 M532 352 L548 356 V446 L532 440 M252 446 C306 436 364 442 388 466 Q400 476 412 466 C436 442 494 436 548 446"/>
 <path d="M294 362 C320 357 350 359 374 370 M294 386 C320 381 350 383 374 394 M294 410 C320 405 336 406 352 411 M426 370 C450 359 480 357 506 362 M426 394 C450 383 480 381 506 386 M426 418 C444 409 462 406 478 406"/>
 <!-- quill rising from the pages -->
 <path fill="$bg" d="M400 306 C384 250 404 178 486 140 C502 208 472 280 400 306 Z"/>
 <path d="M386 342 C398 286 428 214 470 166 M412 262 L384 246 M428 232 L404 210 M420 270 L458 262 M440 232 L474 220"/>
 <!-- reading glasses -->
 <circle cx="262" cy="196" r="27"/><circle cx="334" cy="196" r="27"/>
 <path d="M289 192 Q298 182 307 192 M235 190 L216 170 M361 190 L376 174"/>
 <!-- hill outline and sun -->
 <path d="M222 300 L262 252 L282 274 L308 240 L356 300"/>
 <circle cx="236" cy="248" r="10"/>
 <!-- ink bottle -->
 <path fill="$bg" d="M522 238 H556 V256 C572 262 580 272 580 286 V312 Q580 322 570 322 H508 Q498 322 498 312 V286 C498 272 506 262 522 256 Z"/>
 <path d="M516 238 H562 M514 280 H564 V302 H514 Z"/>
 <!-- bookmark over the top edge -->
 <path fill="$bg" d="M526 80 H570 V172 L548 153 L526 172 Z"/>
 <path d="M548 101 l5 11 12 1 -9 8 3 12 -11 -6 -11 6 3 -12 -9 -8 12 -1 Z" stroke-width="4"/>
 <!-- stacked books breaking the left edge -->
 <g fill="$bg">
  <rect x="124" y="448" width="106" height="26" rx="4"/>
  <rect x="136" y="422" width="92" height="26" rx="4"/>
  <rect x="130" y="396" width="86" height="26" rx="4" transform="rotate(-6 173 409)"/>
 </g>
 <path d="M144 461 H208 M156 435 H200"/>
 <!-- brass lamp, a nod to Kerala -->
 <g transform="translate(648 300)">
  <path fill="$bg" d="M-30 66 H30 L22 84 H-22 Z M-34 92 H34"/>
  <path d="M0 84 V92 M0 30 V66 M-20 30 Q0 48 20 30 Z"/>
  <path d="M0 24 C-12 12 -6 0 0 -14 C6 0 12 12 0 24 Z"/>
 </g>
 <!-- headphones for audio tales -->
 <path d="M630 190 V176 C630 140 686 140 686 176 V190"/>
 <rect x="622" y="184" width="17" height="30" rx="8" fill="$bg"/><rect x="677" y="184" width="17" height="30" rx="8" fill="$bg"/>
 <!-- small sparks -->
 <path d="M170 220 v24 M158 232 h24 M618 450 v20 M608 460 h20 M470 330 l12 -10 M326 322 l-12 -12"/>
</g>
"@ }

function Save-Png($name, $w, $h, $body) {
  $path = Join-Path $PSScriptRoot "$name.svg"
  [IO.File]::WriteAllText($path, "<svg xmlns=`"http://www.w3.org/2000/svg`" width=`"$w`" height=`"$h`" viewBox=`"0 0 $w $h`">$body</svg>")
  $png = Join-Path $PSScriptRoot "$name.png"; $uri = ([Uri]$path).AbsoluteUri
  Start-Process 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe' -Wait -ArgumentList "--headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --window-size=$w,$h --screenshot=`"$png`" `"$uri`""
}

foreach ($t in @(@('orange', '#F6F4F0', '#E8773D', '#23201E', '#E8773D'),
                 @('teal', '#F6F2EA', '#7DBBB2', '#162A35', '#0F6E70'),
                 @('mustard', '#FBF5EA', '#EDB23F', '#2B1B14', '#A9701C'))) {
  $n, $bg, $block, $line, $accent = $t
  $body = "<rect width=`"800`" height=`"800`" fill=`"$bg`"/>" + (Get-Block $block $line $bg) +
    (Get-TextPath 'Tales' 'Bodoni MT' 150 3 400 652 $line 'Bold') +
    "<path stroke=`"$accent`" stroke-width=`"3`" d=`"M200 702 H274 M526 702 H600`"/>" +
    (Get-TextPath 'BY ANJU' 'Bodoni MT' 34 12 400 714 $accent 'Bold')
  Save-Png "icons-$n" 800 800 $body
}
