Clear-Host
# Cambio de condiciones ambientales: el correo se abre como borrador en Outlook (no se envia solo).
# Agrega SOLO js\43-cond-ambiental.js y sube la version de index_v2.html. Respalda public\ completo,
# revisa la sintaxis de todos los JS y comprueba que las correcciones anteriores sigan presentes.
# Al publicar, tambien se publica lo que ya esta en public\ (cambios del chat de diseno).
$ErrorActionPreference = "Stop"
$EmailEsperado = "eduardo.chavez@sag.gob.cl"
$ZipHash   = "330e83c3bfe2e2a454f37032b7bbc8cf8fbe9d50ac735c2953ef2988d4365810"
$NewHash   = "897dd40a7a8acec9f27220c4d3f9703ba8e8fbac9ef2ff02597e98dbfa0dcccc"
$BaseHash  = "e536969dddfa3dee88db61c39b7880d808ab1219d8078a77f6c1fd633704b122"
$VerOld    = "js/43-cond-ambiental.js?v=20261129f"
$VerNew    = "js/43-cond-ambiental.js?v=20261201f"
$Fecha     = Get-Date -Format "yyyyMMdd_HHmmss"
$ZipB64 = @"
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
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
  $Nuevo = Join-Path $Tmp "x\43-cond-ambiental.js"
  if ((Get-Sha $Nuevo) -ne $NewHash) { throw "43-cond-ambiental.js del zip no coincide con su hash." }

  # 3. Comprobaciones previas (solo lectura)
  $p43 = Join-Path $Pub "js\43-cond-ambiental.js"
  $h43 = Get-Sha $p43
  if ($h43 -ne $BaseHash -and $h43 -ne $NewHash) { throw "js\43-cond-ambiental.js de public\ no es la version que revise. No se toco nada. Avisame." }
  if (-not (Select-String -Path (Join-Path $Pub "js\80-inicio.js") -Pattern "_condSolicitudDe" -SimpleMatch -Quiet)) { throw "js\80-inicio.js perdio la correccion de solicitudes de cambio. No se toco nada. Avisame." }
  if (-not (Select-String -Path (Join-Path $Pub "js\48-capacidad.js") -Pattern "parcialPend" -SimpleMatch -Quiet)) { throw "js\48-capacidad.js perdio el cambio de entrega parcial. No se toco nada. Avisame." }
  if (-not (Select-String -Path (Join-Path $Pub "js\10-core.js") -Pattern "condSolicitada:x['Cond Ambiental Solicitada']" -SimpleMatch -Quiet)) { throw "js\10-core.js perdio la correccion que conserva la solicitud de cambio. No se toco nada. Avisame." }
  if (-not (Select-String -Path (Join-Path $Pub "js\40-calendar.js") -Pattern "(a.condSolicitada||'')" -SimpleMatch -Quiet)) { throw "js\40-calendar.js ya no conserva la solicitud de cambio al guardar. No se toco nada. Avisame." }
  $htmlPath = Join-Path $Pub "index_v2.html"
  $bytes = [IO.File]::ReadAllBytes($htmlPath)
  $bom = ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF)
  $enc = New-Object System.Text.UTF8Encoding($bom)
  $html = $enc.GetString($bytes)
  if ($bom) { $html = $html.TrimStart([char]0xFEFF) }
  $yaNuevo = $html.Contains($VerNew)
  if (-not $yaNuevo -and ([regex]::Matches($html, [regex]::Escape($VerOld))).Count -ne 1) { throw "index_v2.html no tiene la referencia esperada a 43-cond-ambiental.js. No se toco nada. Avisame." }

  # 4. Sintaxis de todos los JS de public\js (con el 48 nuevo en lugar del actual)
  $fallas = @()
  $EAP = $ErrorActionPreference; $ErrorActionPreference = "Continue"
  Get-ChildItem (Join-Path $Pub "js") -Filter "*.js" | ForEach-Object {
    $f = if ($_.Name -eq "43-cond-ambiental.js") { $Nuevo } else { $_.FullName }
    $o = (& node --check $f 2>&1 | Out-String)
    if ($LASTEXITCODE -ne 0) { $fallas += "$($_.Name): $($o.Trim().Split("`n")[0])" }
  }
  $ErrorActionPreference = $EAP
  if ($fallas.Count -gt 0) { throw ("Errores de sintaxis; no se publica nada:`n" + ($fallas -join "`n")) }
  Write-Host "Sintaxis de los JS: OK"
  Write-Host "Correcciones anteriores presentes: OK"

  $r = Read-Host "Se agregara el cambio de condiciones ambientales (borrador en Outlook), se respaldara public\ completo y se PUBLICARA todo lo que hay en public\ (incluye el cambio de diseno). Escribe SI para continuar"
  if ($r -ne "SI") { throw "Cancelado por el usuario." }

  # 5. Respaldo completo de public\
  $Bk = Join-Path $CfDeploy "backups\public_completo_$Fecha"
  New-Item -ItemType Directory -Force -Path $Bk | Out-Null
  Copy-Item -Path (Join-Path $Pub "*") -Destination $Bk -Recurse -Force
  Write-Host "Respaldo: $Bk"

  # 6. Aplicar
  if ($h43 -ne $NewHash) { Copy-Item $Nuevo $p43 -Force }
  if (-not $yaNuevo) {
    $html2 = $html.Replace($VerOld, $VerNew)
    [IO.File]::WriteAllText($htmlPath, $html2, $enc)
  }

  # 7. Confirmar
  if (-not (Select-String -Path $p43 -Pattern "_abrirBorradorCondiciones" -Quiet)) { throw "No se encontro _abrirBorradorCondiciones en 43-cond-ambiental.js" }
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
