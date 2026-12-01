Clear-Host
# Capacidad: entrega parcial con variedades pendientes mantiene ocupado el cubiculo.
# Agrega SOLO js\48-capacidad.js y sube la version de index_v2.html. Respalda public\ completo,
# revisa la sintaxis de todos los JS y comprueba que las correcciones anteriores sigan presentes.
# Al publicar, tambien se publica lo que ya esta en public\ (cambios del chat de diseno).
$ErrorActionPreference = "Stop"
$EmailEsperado = "eduardo.chavez@sag.gob.cl"
$ZipHash   = "4f96acba332b9975958a3a07b24224e8f7bc774973e96a4f5c3e975bf609c7e7"
$NewHash   = "d594657c9fc91309a2d1dbc43692683bac660d0c922e08b75d326bb12b4872cb"
$BaseHash  = "e33ab05be553378e4e115d53042dab6e864359de741aca32a15c5211ea758e2b"
$Hash80    = "ed660fe3769f53919cc3241771a22497865e992a934b18e50ebd8aa7acca1ea7"
$VerOld    = "js/48-capacidad.js?v=20261129b"
$VerNew    = "js/48-capacidad.js?v=20261201b"
$Fecha     = Get-Date -Format "yyyyMMdd_HHmmss"
$ZipB64 = @"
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
UEsFBgAAAAABAAEAPQAAAOUoAAAAAA==
"@
function Get-Sha($p) { (Get-FileHash $p -Algorithm SHA256).Hash.ToLower() }
$Tmp = $null
try {
  # 0. Carpeta cf-deploy
  $CfDeploy = "C:\Users\chave\Documents\cf-deploy"
  if (-not (Test-Path "$CfDeploy\public\index_v2.html")) {
    $cand = @()
    foreach ($r in @($env:USERPROFILE, "C:\", "D:\") | Where-Object { $_ -and (Test-Path $_) } | Select-Object -Unique) {
      $cand += Get-ChildItem -Path $r -Directory -Filter "cf-deploy" -Recurse -Depth 5 -ErrorAction SilentlyContinue |
        Where-Object { Test-Path (Join-Path $_.FullName "public\index_v2.html") }
    }
    $cand = @($cand | Sort-Object { (Get-Item (Join-Path $_.FullName "public\index_v2.html")).LastWriteTime } -Descending)
    if ($cand.Count -eq 0) { throw "No encontre la carpeta cf-deploy." }
    $CfDeploy = $cand[0].FullName
  }
  $Pub = Join-Path $CfDeploy "public"
  Write-Host "cf-deploy: $CfDeploy"

  # 1. Node y cuenta de Cloudflare
  if (-not (Get-Command npx.cmd -ErrorAction SilentlyContinue)) {
    $nodeExe = $null
    foreach ($r in @((Split-Path $CfDeploy -Parent), $env:USERPROFILE, "C:\")) {
      $nodeExe = Get-ChildItem -Path $r -Filter "node.exe" -Recurse -Depth 4 -ErrorAction SilentlyContinue |
        Where-Object { Test-Path (Join-Path $_.DirectoryName "npx.cmd") } | Select-Object -First 1
      if ($nodeExe) { break }
    }
    if (-not $nodeExe) { throw "No encontre Node (node.exe con npx.cmd)." }
    $env:Path = "$($nodeExe.DirectoryName);$env:Path"
  }
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "No encontre node para revisar la sintaxis." }
  Set-Location $CfDeploy
  $EAP = $ErrorActionPreference; $ErrorActionPreference = "Continue"
  $who = (& npx.cmd wrangler whoami 2>&1 | Out-String)
  $ErrorActionPreference = $EAP
  if ($who -notmatch [regex]::Escape($EmailEsperado)) { throw "wrangler whoami no muestra $EmailEsperado. Inicia sesion con esa cuenta." }

  # 2. Zip incluido en este script
  $Tmp = Join-Path $CfDeploy "_tmp_capacidad2_$Fecha"
  New-Item -ItemType Directory -Force -Path $Tmp | Out-Null
  $Zip = Join-Path $Tmp "entrega.zip"
  [IO.File]::WriteAllBytes($Zip, [Convert]::FromBase64String(($ZipB64 -replace "\s","")))
  if ((Get-Sha $Zip) -ne $ZipHash) { throw "El zip incluido en el script no coincide con su hash." }
  Expand-Archive -Path $Zip -DestinationPath (Join-Path $Tmp "x") -Force
  $Nuevo = Join-Path $Tmp "x\48-capacidad.js"
  if ((Get-Sha $Nuevo) -ne $NewHash) { throw "48-capacidad.js del zip no coincide con su hash." }

  # 3. Comprobaciones previas (solo lectura)
  $p48 = Join-Path $Pub "js\48-capacidad.js"
  $h48 = Get-Sha $p48
  if ($h48 -ne $BaseHash -and $h48 -ne $NewHash) { throw "js\48-capacidad.js de public\ no es la version que revise. No se toco nada. Avisame." }
  $p80 = Join-Path $Pub "js\80-inicio.js"
  if ((Get-Sha $p80) -ne $Hash80) { throw "js\80-inicio.js cambio: la correccion de solicitudes de cambio podria haberse perdido. No se toco nada. Avisame." }
  if (-not (Select-String -Path (Join-Path $Pub "js\10-core.js") -Pattern "condSolicitada:x['Cond Ambiental Solicitada']" -SimpleMatch -Quiet)) { throw "js\10-core.js perdio la correccion que conserva la solicitud de cambio. No se toco nada. Avisame." }
  if (-not (Select-String -Path (Join-Path $Pub "js\40-calendar.js") -Pattern "(a.condSolicitada||'')" -SimpleMatch -Quiet)) { throw "js\40-calendar.js ya no conserva la solicitud de cambio al guardar. No se toco nada. Avisame." }
  $htmlPath = Join-Path $Pub "index_v2.html"
  $bytes = [IO.File]::ReadAllBytes($htmlPath)
  $bom = ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF)
  $enc = New-Object System.Text.UTF8Encoding($bom)
  $html = $enc.GetString($bytes)
  if ($bom) { $html = $html.TrimStart([char]0xFEFF) }
  $yaNuevo = $html.Contains($VerNew)
  if (-not $yaNuevo -and ([regex]::Matches($html, [regex]::Escape($VerOld))).Count -ne 1) { throw "index_v2.html no tiene la referencia esperada a 48-capacidad.js. No se toco nada. Avisame." }

  # 4. Sintaxis de todos los JS de public\js (con el 48 nuevo en lugar del actual)
  $fallas = @()
  $EAP = $ErrorActionPreference; $ErrorActionPreference = "Continue"
  Get-ChildItem (Join-Path $Pub "js") -Filter "*.js" | ForEach-Object {
    $f = if ($_.Name -eq "48-capacidad.js") { $Nuevo } else { $_.FullName }
    $o = (& node --check $f 2>&1 | Out-String)
    if ($LASTEXITCODE -ne 0) { $fallas += "$($_.Name): $($o.Trim().Split("`n")[0])" }
  }
  $ErrorActionPreference = $EAP
  if ($fallas.Count -gt 0) { throw ("Errores de sintaxis; no se publica nada:`n" + ($fallas -join "`n")) }
  Write-Host "Sintaxis de los JS: OK"
  Write-Host "Correcciones anteriores presentes: OK"

  $r = Read-Host "Se agregara el cambio de Capacidad, se respaldara public\ completo y se PUBLICARA todo lo que hay en public\ (incluye el cambio de diseno). Escribe SI para continuar"
  if ($r -ne "SI") { throw "Cancelado por el usuario." }

  # 5. Respaldo completo de public\
  $Bk = Join-Path $CfDeploy "backups\public_completo_$Fecha"
  New-Item -ItemType Directory -Force -Path $Bk | Out-Null
  Copy-Item -Path (Join-Path $Pub "*") -Destination $Bk -Recurse -Force
  Write-Host "Respaldo: $Bk"

  # 6. Aplicar
  if ($h48 -ne $NewHash) { Copy-Item $Nuevo $p48 -Force }
  if (-not $yaNuevo) {
    $html2 = $html.Replace($VerOld, $VerNew)
    [IO.File]::WriteAllText($htmlPath, $html2, $enc)
  }

  # 7. Confirmar
  if (-not (Select-String -Path $p48 -Pattern "parcialPend" -Quiet)) { throw "No se encontro parcialPend en 48-capacidad.js" }
  if (-not (Select-String -Path $htmlPath -Pattern ([regex]::Escape($VerNew)) -Quiet)) { throw "index_v2.html no tiene la version nueva" }

  # 8. Publicar
  $EAP = $ErrorActionPreference; $ErrorActionPreference = "Continue"
  & npx.cmd wrangler deploy 2>&1 | ForEach-Object { Write-Host $_ }
  $codigo = $LASTEXITCODE
  $ErrorActionPreference = $EAP
  if ($codigo -ne 0) { throw "wrangler deploy fallo (codigo $codigo). Para volver atras copia el contenido de $Bk a $Pub" }

  Remove-Item $Tmp -Recurse -Force
  Write-Host "Si algo falla en el sitio, para volver atras: copia el contenido de $Bk a $Pub y ejecuta npx.cmd wrangler deploy"
  Write-Host "LISTO"
} catch {
  Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
}
