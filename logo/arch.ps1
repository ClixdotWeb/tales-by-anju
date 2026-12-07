Add-Type -AssemblyName PresentationCore, WindowsBase
$inv = [Globalization.CultureInfo]::InvariantCulture
$src = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'build.ps1'))
$from = $src.IndexOf('function Get-TextPath'); $to = $src.IndexOf('# Marks are drawn')
Invoke-Expression $src.Substring($from, $to - $from)

function Get-ArcText($text, $cx, $cy, $r, [double]$from, [double]$to, $fill) {
  $step = ($to - $from) / ($text.Length - 1); $out = ''
  for ($i = 0; $i -lt $text.Length; $i++) {
    if ($text[$i] -eq ' ') { continue }
    $a = $from + $step * $i; $rad = $a * [Math]::PI / 180
    $x = $cx + $r * [Math]::Cos($rad); $y = $cy + $r * [Math]::Sin($rad)
    $out += "<g transform=`"translate($($x.ToString($inv)) $($y.ToString($inv))) rotate($(($a + 90).ToString($inv)))`">" + (Get-TextPath "$($text[$i])" 'Century Gothic' 29 0 0 0 $fill 'Bold') + '</g>'
  }
  $out
}

function Get-Scene($c, $bg) { @"
<g fill="none" stroke="$c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
 <!-- face in profile, looking down at the book -->
 <path d="M374 244 C364 254 359 264 361 274 L349 292 Q348 299 361 298 Q358 303 363 307 Q359 311 363 315 C363 329 375 336 391 333 C402 330 410 322 415 312"/>
 <path d="M370 273 Q378 280 388 275 M371 261 Q379 256 389 259"/>
 <!-- solid hair with a bun -->
 <circle cx="478" cy="232" r="27" fill="$c"/>
 <path fill="$c" d="M368 246 C374 212 418 198 450 216 C482 236 474 280 482 308 C487 328 496 340 506 346 C484 362 450 358 434 340 C420 323 424 298 417 284 C410 298 395 294 396 280 C396 262 386 250 368 246 Z"/>
 <circle cx="406" cy="296" r="3" fill="$c"/>
 <!-- neck, shoulders and back -->
 <path d="M398 334 C399 345 396 354 389 360 C371 366 357 381 350 400 M428 345 L431 356 C468 366 491 393 497 428 L503 482 M391 360 Q408 374 430 356"/>
 <!-- arm resting on the table -->
 <path d="M456 398 C462 434 454 466 428 476 C404 484 362 476 326 465 M418 408 C420 428 413 443 399 447 C382 451 362 447 346 442"/>
 <!-- open book -->
 <path fill="$bg" d="M292 460 C272 443 246 438 220 442 L236 368 C262 365 286 375 300 394 C313 373 336 361 364 360 L346 432 C324 434 306 445 292 460 Z"/>
 <path d="M300 394 L292 460 M246 387 Q266 387 282 396 M242 405 Q262 405 278 414 M313 394 Q328 382 346 380 M309 413 Q324 401 342 399"/>
 <path fill="$bg" d="M326 465 C310 468 297 461 299 450 C300 440 314 436 330 440 L346 442"/>
 <path d="M302 451 L320 454"/>
 <!-- table and a small stack of books -->
 <path d="M180 482 H620"/>
 <path d="M524 464 H600 V482 H524 Z M534 447 H592 V464 H534 Z"/>
 <path fill="$c" d="M522 432 H588 V447 H522 Z"/>
 <!-- a little spark of story -->
 <path d="M214 410 L198 402 M220 388 L210 374 M240 348 L238 332"/>
</g>
"@ }

function Save-Png($name, $w, $h, $body) {
  $path = Join-Path $PSScriptRoot "$name.svg"
  [IO.File]::WriteAllText($path, "<svg xmlns=`"http://www.w3.org/2000/svg`" width=`"$w`" height=`"$h`" viewBox=`"0 0 $w $h`">$body</svg>")
  $png = Join-Path $PSScriptRoot "$name.png"; $uri = ([Uri]$path).AbsoluteUri
  Start-Process 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe' -Wait -ArgumentList "--headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --window-size=$w,$h --screenshot=`"$png`" `"$uri`""
}

foreach ($t in @(@('orange', '#F8F7F5', '#DC4A1E'), @('teal', '#F7F4EE', '#12605F'), @('brown', '#FBF3EA', '#5A3321'), @('reverse', '#DC4A1E', '#FFF6EC'))) {
  $n, $bg, $c = $t
  $body = "<rect width=`"800`" height=`"800`" fill=`"$bg`"/>" +
    (Get-ArcText 'BOOKS & STORIES' 400 360 214 -148 6 $c) + (Get-Scene $c $bg) +
    (Get-TextPath 'Tales' 'Georgia' 132 1 400 610 $c 'Bold') +
    (Get-TextPath 'BY ANJU' 'Century Gothic' 30 12 400 668 $c 'Bold')
  Save-Png "arch-$n" 800 800 $body
}
