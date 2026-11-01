$archivos = Get-ChildItem -Path src -Recurse -File -Include *.tsx,*.ts

# Mapa: texto dañado -> texto correcto. Los caracteres se escriben con su código Unicode.
$mapa = @{
  ([char]0x00C3 + [char]0x00A1) = [char]0x00E1   # á
  ([char]0x00C3 + [char]0x00A9) = [char]0x00E9   # é
  ([char]0x00C3 + [char]0x00AD) = [char]0x00ED   # í
  ([char]0x00C3 + [char]0x00B3) = [char]0x00F3   # ó
  ([char]0x00C3 + [char]0x00BA) = [char]0x00FA   # ú
  ([char]0x00C3 + [char]0x00B1) = [char]0x00F1   # ñ
  ([char]0x00C2 + [char]0x00BF) = [char]0x00BF   # ¿
  ([char]0x00C2 + [char]0x00A1) = [char]0x00A1   # ¡
  ([char]0x00C2 + [char]0x00BA) = [char]0x00BA   # º
  ([char]0x00C2 + [char]0x00B7) = [char]0x00B7   # ·
  ([char]0x00C2 + [char]0x00A0) = " "            # espacio sin ruptura
}

foreach ($f in $archivos) {
  $texto = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
  $corregido = $texto
  foreach ($clave in $mapa.Keys) {
    $corregido = $corregido.Replace($clave, $mapa[$clave])
  }
  if ($corregido -ne $texto) {
    [System.IO.File]::WriteAllText($f.FullName, $corregido, [System.Text.UTF8Encoding]::new($false))
    Write-Host "Corregido: $($f.Name)"
  }
}