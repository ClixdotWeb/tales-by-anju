Add-Type -AssemblyName PresentationCore, WindowsBase
# face profile redrawn as clean vector strokes (coordinates follow the supplied artwork)
$d = 'M820,735 C875,775 897,835 897,885 C897,915 898,930 905,945 C922,980 950,995 975,1010 C992,1028 975,1052 955,1062 C952,1080 962,1090 972,1100 C975,1118 965,1130 952,1137 C975,1145 975,1165 955,1172 C942,1190 965,1200 958,1228 C948,1268 895,1272 850,1270 C730,1262 622,1220 622,1115 C622,1050 660,1010 700,975 C785,900 835,830 820,735 M908,945 C935,900 940,815 895,755 C845,685 750,655 675,700 C590,755 570,880 622,975 M850,1270 C815,1285 792,1325 782,1375 M765,932 C792,900 825,880 862,882 M785,978 Q828,1006 868,972 M803,990 L798,1006 M825,993 L826,1011 M847,988 L854,1003 M915,1142 Q948,1137 970,1105'
$svg = "<svg xmlns=`"http://www.w3.org/2000/svg`" viewBox=`"0 0 512 512`"><circle cx=`"256`" cy=`"256`" r=`"256`" fill=`"#2B1B14`"/><path transform=`"translate(256 256) scale(0.58) translate(-787 -1022)`" fill=`"none`" stroke=`"#F5EBDD`" stroke-width=`"22`" stroke-linecap=`"round`" stroke-linejoin=`"round`" d=`"$d`"/></svg>"
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'favicon.svg'), $svg)
function Get-Brush($hex) { New-Object Windows.Media.SolidColorBrush([Windows.Media.ColorConverter]::ConvertFromString($hex)) }
foreach ($size in 512, 180, 32) {
  $dv = New-Object Windows.Media.DrawingVisual; $dc = $dv.RenderOpen()
  $dc.PushTransform((New-Object Windows.Media.ScaleTransform(($size / 512), ($size / 512))))
  $dc.DrawEllipse((Get-Brush '#2B1B14'), $null, (New-Object Windows.Point(256, 256)), 256, 256)
  $m = New-Object Windows.Media.Matrix(0.58, 0, 0, 0.58, (256 - 787 * 0.58), (256 - 1022 * 0.58))
  $dc.PushTransform((New-Object Windows.Media.MatrixTransform($m)))
  $pen = New-Object Windows.Media.Pen((Get-Brush '#F5EBDD'), 22)
  $pen.StartLineCap = 'Round'; $pen.EndLineCap = 'Round'; $pen.LineJoin = 'Round'
  $dc.DrawGeometry($null, $pen, [Windows.Media.Geometry]::Parse($d))
  $dc.Close()
  $rt = New-Object Windows.Media.Imaging.RenderTargetBitmap($size, $size, 96, 96, [Windows.Media.PixelFormats]::Pbgra32)
  $rt.Render($dv)
  $enc = New-Object Windows.Media.Imaging.PngBitmapEncoder
  $enc.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($rt))
  $fs = [IO.File]::Create((Join-Path $PSScriptRoot "favicon-$size.png")); $enc.Save($fs); $fs.Close()
}
