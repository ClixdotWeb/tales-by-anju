Add-Type -AssemblyName PresentationCore, WindowsBase
$inv = [Globalization.CultureInfo]::InvariantCulture

# reuse the text-to-outline function from build.ps1
$src = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'build.ps1'))
$from = $src.IndexOf('function Get-TextPath'); $to = $src.IndexOf('# Marks are drawn')
Invoke-Expression $src.Substring($from, $to - $from)

function Get-Art($line, $accent) { @"
<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="6">
<path stroke="$accent" stroke-width="4" d="M150 524 C70 470 30 390 36 298 C45 150 160 44 300 44 C440 44 556 150 564 298 C569 383 541 450 482 501"/>
<g stroke="$line">
 <path d="M300 136 C311 150 316 163 314 176 Q317 187 328 198 Q329 205 316 206 Q313 211 317 215 Q312 219 315 224 C316 238 304 246 288 243 C274 240 264 232 257 221"/>
 <path d="M300 136 C284 106 234 100 209 131 C190 155 191 182 203 203"/>
 <path d="M300 136 C292 166 264 174 251 196 C243 209 246 219 257 221"/>
 <path d="M203 203 C170 189 144 218 160 246 C176 273 219 263 218 232 C217 218 210 209 203 203 C194 218 196 236 212 242"/>
 <path d="M292 164 Q300 158 309 163 M289 178 Q298 186 309 179"/>
 <path d="M285 243 C283 258 288 270 299 279 C314 291 320 306 317 322"/>
 <path d="M240 233 C240 252 231 265 216 274 C172 301 150 368 158 436 C163 480 187 502 226 505"/>
 <path d="M237 300 C219 331 209 378 232 395 C253 409 292 372 338 340 C352 333 356 318 343 313 C332 310 322 320 310 329 C292 343 274 359 257 366 C254 353 258 338 267 323"/>
 <path d="M254 430 C300 410 340 366 386 364 C420 363 437 382 430 409 L405 492 C426 495 458 497 466 510 C470 519 460 522 446 522 L232 522"/>
 <path d="M226 505 C270 507 318 480 354 436"/>
</g>
<path stroke="$accent" d="M386 346 L331 319 L346 258 L394 288 L448 252 L441 316 L386 346 L394 288"/>
</g>
"@ }

function Save-Svg($name, $w, $h, $body) {
  $path = Join-Path $PSScriptRoot "$name.svg"
  [IO.File]::WriteAllText($path, "<svg xmlns=`"http://www.w3.org/2000/svg`" width=`"$w`" height=`"$h`" viewBox=`"0 0 $w $h`">$body</svg>")
  $png = Join-Path $PSScriptRoot "$name.png"
  $uri = ([Uri]$path).AbsoluteUri
  Start-Process 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe' -Wait -ArgumentList "--headless=new --disable-gpu --hide-scrollbars --default-background-color=00000000 --force-device-scale-factor=2 --window-size=$w,$h --screenshot=`"$png`" `"$uri`""
}

$ink = '#2B1B14'; $cream = '#FBF3EA'
foreach ($v in @(@('light', $cream, $ink, '#B8862F'), @('dark', $ink, $cream, '#D4A24C'), @('transparent', 'none', $ink, '#B8862F'))) {
  $n, $bg, $line, $acc = $v
  $body = "<rect width=`"600`" height=`"760`" fill=`"$bg`"/>" + (Get-Art $line $acc) +
    (Get-TextPath 'TALES' 'Bodoni MT' 112 18 300 656 $line 'Bold') +
    (Get-TextPath 'BY ANJU' 'Bodoni MT' 38 15 300 718 $acc 'Bold')
  Save-Svg "original-$n" 600 760 $body
}
foreach ($v in @(@('light-bg', $ink, '#B8862F'), @('dark-bg', $cream, '#D4A24C'))) {
  $n, $line, $acc = $v
  $body = "<g transform=`"translate(0,4) scale(0.5)`">" + (Get-Art $line $acc) + "</g>" +
    (Get-TextPath 'TALES' 'Bodoni MT' 128 18 590 156 $line 'Bold') +
    (Get-TextPath 'BY ANJU' 'Bodoni MT' 44 18 590 232 $acc 'Bold')
  Save-Svg "original-header-for-$n" 880 292 $body
}
$body = "<rect width=`"1080`" height=`"1080`" fill=`"$ink`"/><g transform=`"translate(273,150) scale(0.89)`">" + (Get-Art $cream '#D4A24C') + "</g>" +
  (Get-TextPath 'TALES' 'Bodoni MT' 118 17 540 762 $cream 'Bold') +
  (Get-TextPath 'BY ANJU' 'Bodoni MT' 44 17 540 842 '#D4A24C' 'Bold')
Save-Svg 'original-profile' 1080 1080 $body
