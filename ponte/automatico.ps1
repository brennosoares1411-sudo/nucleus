# Liga ou desliga a ponte junto com o Windows, sem janela. Uso: ligar-automatico.bat e desligar-automatico.bat.
# Nao precisa de administrador: usa a pasta Inicializar ou o registro de inicio do seu usuario.
param([ValidateSet('ligar', 'desligar')][string]$Acao = 'ligar')
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$inicializar = [Environment]::GetFolderPath('Startup') # vazio se o Windows nao achar a pasta
$atalho = if ($inicializar) { Join-Path $inicializar 'Ponte do Nucleus.lnk' }

$chaveRun = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$nomeRun = 'Ponte do Nucleus'

# Roda um passo; se o Windows negar, diz qual foi e segue em frente.
function Passo($nome, [scriptblock]$fazer) {
  try { & $fazer | Out-Null; return $true }
  catch { Write-Host "[FALHOU] ${nome}: $($_.Exception.Message)"; return $false }
}

# Para a ponte que estiver rodando (primeiro o laco, para ele nao religar).
$null = Passo 'Parar a ponte antiga' {
  foreach ($alvo in @(@('cmd.exe', '*automatico-laco.bat*'), @('node.exe', '*ponte.mjs*'))) {
    Get-CimInstance Win32_Process -Filter "Name='$($alvo[0])'" |
      Where-Object { $_.CommandLine -like $alvo[1] } |
      ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  }
}

if ($Acao -eq 'desligar') {
  $a = Passo 'Apagar o atalho' { if ($atalho -and (Test-Path -LiteralPath $atalho)) { Remove-Item -LiteralPath $atalho } }
  $b = Passo 'Apagar o registro de inicio' { if ((Get-Item $chaveRun -ErrorAction SilentlyContinue).Property -contains $nomeRun) { Remove-ItemProperty -Path $chaveRun -Name $nomeRun } }
  if ($a -and $b) { Write-Host 'Pronto. A ponte nao liga mais com o Windows. Para usar, abra o iniciar.bat.'; exit 0 }
  Write-Host 'Nao consegui desfazer tudo. Mande um print desta janela.'
  exit 1
}

# A partida escreve os registros em dados; sem permissao ali, ela nao funciona.
$escreve = Passo "Escrever na pasta $(Join-Path $PSScriptRoot 'dados')" {
  foreach ($arq in 'inicio.log', 'tailscale.log', 'ponte.log') {
    $f = [IO.File]::Open((Join-Path $PSScriptRoot "dados\$arq"), 'OpenOrCreate', 'Write', 'ReadWrite'); $f.Close()
  }
}
if (-not $escreve) { Write-Host 'Sem isso a ponte nao liga sozinha. Mande um print desta janela.'; exit 1 }

# 1o jeito: atalho na pasta Inicializar. Se o Windows negar, 2o jeito: registro de inicio do seu usuario.
$liga = Passo 'Criar o atalho na pasta Inicializar' {
  if (-not $atalho) { throw 'O Windows nao achou a pasta Inicializar.' }
  $s = (New-Object -ComObject WScript.Shell).CreateShortcut($atalho)
  $s.TargetPath = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
  $s.Arguments = "-NoProfile -WindowStyle Hidden -Command `"Start-Process cmd.exe -ArgumentList '/c automatico-laco.bat' -WindowStyle Hidden`""
  $s.WorkingDirectory = $PSScriptRoot
  $s.WindowStyle = 7
  $s.Description = 'Ponte do Nucleus (Estudos)'
  $s.Save()
}
if ($liga) {
  # So um dos dois jeitos fica valendo.
  $null = Passo 'Apagar o registro de inicio antigo' { if ((Get-Item $chaveRun -ErrorAction SilentlyContinue).Property -contains $nomeRun) { Remove-ItemProperty -Path $chaveRun -Name $nomeRun } }
} else {
  Write-Host 'Tentando o outro jeito...'
  $liga = Passo 'Gravar o registro de inicio' {
    $pasta = $PSScriptRoot.Replace("'", "''")
    $linha = "powershell.exe -NoProfile -WindowStyle Hidden -Command `"Start-Process cmd.exe '/c automatico-laco.bat' -WorkingDirectory '$pasta' -WindowStyle Hidden`""
    if ($linha.Length -gt 260) { throw 'O caminho da pasta da ponte e comprido demais. Mova a pasta para um lugar mais curto, como C:\ponte.' }
    if (-not (Test-Path $chaveRun)) { New-Item -Path $chaveRun -Force }
    Set-ItemProperty -Path $chaveRun -Name $nomeRun -Value $linha
  }
}
$null = Passo 'Ligar a ponte agora' { Start-Process -FilePath 'cmd.exe' -ArgumentList '/c automatico-laco.bat' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden }

$porta = 8787
try { $c = Get-Content -Raw -LiteralPath 'dados\config.json' | ConvertFrom-Json; if ($c.porta) { $porta = $c.porta } } catch { }
Write-Host 'Ligando a ponte...'
$ok = $false
for ($i = 0; $i -lt 20 -and -not $ok; $i++) {
  Start-Sleep -Seconds 1
  try { $ok = (Invoke-RestMethod -Uri "http://127.0.0.1:$porta/saude" -TimeoutSec 2).ponte -eq 'nucleus' } catch { }
}
if ($ok -and $liga) {
  Write-Host 'Pronto. A ponte esta ligada, sem janela, e vai ligar sozinha com o Windows.'
  Write-Host 'Pode fechar esta janela.'
} elseif ($ok) {
  Write-Host 'A ponte esta ligada agora, mas NAO vai ligar sozinha com o Windows. Mande um print desta janela.'
} else {
  Write-Host 'A ponte nao respondeu. Mande um print desta janela. Motivo:'
  if (Test-Path -LiteralPath 'dados\ponte.log') { Get-Content -LiteralPath 'dados\ponte.log' -Tail 8 -Encoding UTF8 | Where-Object { $_ -notmatch '#|Chave:' } }
}
if (-not (Get-Command tailscale -ErrorAction SilentlyContinue)) { Write-Host 'Aviso: nao achei o Tailscale neste PC. Instale em https://tailscale.com/download' }
