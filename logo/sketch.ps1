Add-Type -AssemblyName PresentationCore, WindowsBase
$inv = [Globalization.CultureInfo]::InvariantCulture

# reuse the text-to-outline function from build.ps1
$src = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'build.ps1'))
$from = $src.IndexOf('function Get-TextPath'); $to = $src.IndexOf('# Marks are drawn')
Invoke-Expression $src.Substring($from, $to - $from)

function Get-Art($line, $accent) { @"
<g transform="translate(3,-4) scale(0.85)">
<g fill="none" stroke="$line" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">
 <path d="M338 132 C350 148 354 163 351 176 C354 188 364 195 366 202 Q366 210 353 209 C351 215 357 219 351 224 C355 228 350 231 350 236 C348 249 333 254 318 248 C305 243 294 233 288 222 M352 223 Q346 226 340 222"/>
 <path d="M324 178 Q334 186 346 180 M321 164 Q334 156 346 162"/>
 <path d="M338 132 C326 95 272 84 237 108 C205 130 201 170 207 202 C214 238 178 250 183 285 C189 318 158 330 157 362 C156 387 170 402 189 405"/>
 <path d="M334 126 C324 152 300 160 280 171 C260 190 278 216 263 241 C248 266 267 285 252 311 C245 322 237 326 233 334"/>
 <path d="M302 240 C300 258 305 270 317 279 C340 295 351 320 343 352 M263 274 C274 297 298 298 317 279"/>
 <path d="M184 405 C170 448 172 501 193 535 C194 580 224 614 292 619 L470 622"/>
 <path d="M232 334 C219 372 203 424 219 453 C234 478 270 466 302 451 L374 416 C390 408 404 398 399 389"/>
 <path d="M268 346 C268 374 255 403 264 421 C291 417 325 399 357 384 L374 378"/>
 <path d="M193 535 C242 558 310 521 380 501 C432 487 471 497 486 531 C497 561 512 599 541 616 C525 626 498 626 470 622 M268 582 C320 576 378 552 420 530"/>
</g>
<path fill="none" stroke="$accent" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" d="M420 402 C401 385 380 376 356 374 L372 304 C398 306 421 316 436 334 C454 314 478 302 507 299 L490 372 C464 375 439 386 420 402 L436 334"/>
<path fill="none" stroke="$line" stroke-width="5.5" stroke-linecap="round" d="M399 389 C395 380 384 378 372 380"/>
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
  Save-Svg "sketch-$n" 600 760 $body
}
foreach ($v in @(@('light-bg', $ink, '#B8862F'), @('dark-bg', $cream, '#D4A24C'))) {
  $n, $line, $acc = $v
  $body = "<g transform=`"translate(0,4) scale(0.5)`">" + (Get-Art $line $acc) + "</g>" +
    (Get-TextPath 'TALES' 'Bodoni MT' 128 18 590 156 $line 'Bold') +
    (Get-TextPath 'BY ANJU' 'Bodoni MT' 44 18 590 232 $acc 'Bold')
  Save-Svg "sketch-header-for-$n" 880 292 $body
}
$body = "<rect width=`"1080`" height=`"1080`" fill=`"$ink`"/><g transform=`"translate(273,150) scale(0.89)`">" + (Get-Art $cream '#D4A24C') + "</g>" +
  (Get-TextPath 'TALES' 'Bodoni MT' 118 17 540 762 $cream 'Bold') +
  (Get-TextPath 'BY ANJU' 'Bodoni MT' 44 17 540 842 '#D4A24C' 'Bold')
Save-Svg 'sketch-profile' 1080 1080 $body
