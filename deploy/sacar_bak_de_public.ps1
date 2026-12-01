Clear-Host
# Saca de public\ los respaldos *.bak* (hoy se publican en el sitio), los guarda en backups\
# y publica. Tambien crea public\.assetsignore para que los respaldos futuros no se publiquen.
$ErrorActionPreference = "Stop"
$EmailEsperado = "eduardo.chavez@sag.gob.cl"
$Fecha = Get-Date -Format "yyyyMMdd_HHmmss"
function Get-Sha($p) { (Get-FileHash $p -Algorithm SHA256).Hash.ToLower() }
try {
  # 0. Carpeta cf-deploy
  $CfDeploy = "C:\Users\chave\Documents\cf-deploy"
  if (-not (Test-Path "$CfDeploy\public\index_v2.html")) { throw "No existe $CfDeploy\public\index_v2.html" }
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
  Set-Location $CfDeploy
  $EAP = $ErrorActionPreference; $ErrorActionPreference = "Continue"
  $who = (& npx.cmd wrangler whoami 2>&1 | Out-String)
  $ErrorActionPreference = $EAP
  if ($who -notmatch [regex]::Escape($EmailEsperado)) { throw "wrangler whoami no muestra $EmailEsperado. Inicia sesion con esa cuenta." }

  # 2. Respaldos dentro de public\
  $baks = @(Get-ChildItem $Pub -Recurse -File | Where-Object { $_.Name -like "*.bak*" })
  Write-Host "Respaldos .bak dentro de public\: $($baks.Count)"
  $baks | ForEach-Object { Write-Host ("  " + $_.FullName.Substring($Pub.Length)) }

  # 3. Ninguno debe estar referenciado por la pagina
  $html = [IO.File]::ReadAllText((Join-Path $Pub "index_v2.html"))
  foreach ($b in $baks) { if ($html.Contains($b.Name)) { throw "index_v2.html referencia $($b.Name). No se toco nada. Avisame." } }

  $r = Read-Host "Se moveran $($baks.Count) respaldo(s) a backups\ (con copia verificada) y se PUBLICARA el sitio. Escribe SI para continuar"
  if ($r -ne "SI") { throw "Cancelado por el usuario." }

  # 4. Copiar a backups\ (verificando hash) y recien entonces sacar de public\
  $Dest = Join-Path $CfDeploy "backups\bak_sacados_de_public_$Fecha"
  New-Item -ItemType Directory -Force -Path $Dest | Out-Null
  foreach ($b in $baks) {
    $rel = $b.FullName.Substring($Pub.Length).TrimStart('\')
    $d = Join-Path $Dest $rel
    New-Item -ItemType Directory -Force -Path (Split-Path $d) | Out-Null
    Copy-Item $b.FullName $d -Force
    if ((Get-Sha $b.FullName) -ne (Get-Sha $d)) { throw "La copia de $rel no coincide. No se borro nada de public\." }
  }
  foreach ($b in $baks) { Remove-Item $b.FullName -Force }
  Write-Host "Respaldos guardados en: $Dest"

  # 5. Evitar que los respaldos futuros se publiquen
  $ai = Join-Path $Pub ".assetsignore"
  if (-not (Test-Path $ai)) { [IO.File]::WriteAllText($ai, "*.bak*`r`n") }
  elseif (-not (Select-String -Path $ai -Pattern "*.bak*" -SimpleMatch -Quiet)) { Add-Content -Path $ai -Value "*.bak*" }

  # 6. Confirmar
  $quedan = @(Get-ChildItem $Pub -Recurse -File | Where-Object { $_.Name -like "*.bak*" })
  if ($quedan.Count -gt 0) { throw "Quedan $($quedan.Count) respaldos en public\." }

  # 7. Publicar
  $EAP = $ErrorActionPreference; $ErrorActionPreference = "Continue"
  & npx.cmd wrangler deploy 2>&1 | ForEach-Object { Write-Host $_ }
  $codigo = $LASTEXITCODE
  $ErrorActionPreference = $EAP
  if ($codigo -ne 0) { throw "wrangler deploy fallo (codigo $codigo). Los respaldos estan en $Dest" }
  Write-Host "LISTO"
} catch {
  Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
}
