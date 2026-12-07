Add-Type -AssemblyName PresentationCore, WindowsBase
$inv = [Globalization.CultureInfo]::InvariantCulture
$src = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'build.ps1'))
$from = $src.IndexOf('function Get-TextPath'); $to = $src.IndexOf('# Marks are drawn')
Invoke-Expression $src.Substring($from, $to - $from)

$ink = '#2B1B14'; $cream = '#FBF3EA'; $gold = '#C8963E'

# D: an open book standing on its edges = the letter A (Anju) = a mountain peak
function Get-Peak($line, $accent) { @"
<path fill="$line" d="M197 40 L197 270 L48 336 Z"/>
<g fill="none" stroke="$line" stroke-width="7" stroke-linejoin="miter">
 <path d="M203 46 L352 336 L203 270"/>
 <path d="M203 94 L321 324 M203 142 L290 311 M203 190 L259 297"/>
</g>
<path fill="$accent" d="M112 216 H322 L306 232 L322 248 H96 Z"/>
"@ }

# E: the Malayalam first letter of Anju, set on a book cover with a ribbon
function Get-Cover($line, $accent, $bg) {
  $letter = Get-TextPath ([string][char]0x0D05) 'Nirmala UI' 100 0 217 222 $bg 'Bold'
  @"
<path fill="$line" d="M84 28 H306 Q322 28 322 44 V306 H104 Q84 306 84 326 V48 Q84 28 104 28 Z"/>
<path fill="none" stroke="$line" stroke-width="7" stroke-linecap="round" d="M322 306 V362 H106 C76 362 76 310 106 308 M108 335 H322"/>
<path fill="none" stroke="$bg" stroke-width="4" d="M112 28 V306"/>
<path fill="$accent" d="M262 28 H292 V112 L277 96 L262 112 Z"/>
$letter
"@ }

$sheet = "<rect width=`"960`" height=`"1100`" fill=`"#F3E6D3`"/>"
$x = 40
foreach ($id in 'D', 'E') {
  $y = 30
  foreach ($t in @(@('light', $cream, $ink, $gold), @('dark', $ink, $cream, '#D4A24C'))) {
    $n, $bg, $line, $acc = $t
    $mark = if ($id -eq 'D') { Get-Peak $line $acc } else { Get-Cover $line $acc $bg }
    $body = $mark + (Get-TextPath 'TALES' 'Bodoni MT' 80 14 200 446 $line 'Bold') + (Get-TextPath 'BY ANJU' 'Bodoni MT' 28 12 200 490 $acc 'Bold')
    $svg = "<svg xmlns=`"http://www.w3.org/2000/svg`" width=`"400`" height=`"520`" viewBox=`"0 0 400 520`"><rect width=`"400`" height=`"520`" fill=`"$bg`"/>$body</svg>"
    [IO.File]::WriteAllText((Join-Path $PSScriptRoot "concept-$id-$n.svg"), $svg)
    $sheet += "<g transform=`"translate($x,$y)`"><rect width=`"400`" height=`"520`" rx=`"16`" fill=`"$bg`"/>$body</g>"
    $y += 540
  }
  $x += 480
}
$path = Join-Path $PSScriptRoot 'overview-2.svg'
[IO.File]::WriteAllText($path, "<svg xmlns=`"http://www.w3.org/2000/svg`" width=`"960`" height=`"1100`">$sheet</svg>")
$png = Join-Path $PSScriptRoot 'overview-2.png'
$uri = ([Uri]$path).AbsoluteUri
Start-Process 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe' -Wait -ArgumentList "--headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --window-size=960,1100 --screenshot=`"$png`" `"$uri`""
