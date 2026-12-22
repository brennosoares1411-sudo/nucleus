# Liga ou desliga a ponte junto com o Windows, sem janela. Uso: ligar-automatico.bat e desligar-automatico.bat.
# Nao precisa de administrador: cria um atalho na pasta Inicializar do seu usuario.
param([ValidateSet('ligar', 'desligar')][string]$Acao = 'ligar')
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$atalho = Join-Path ([Environment]::GetFolderPath('Startup')) 'Ponte do Nucleus.lnk'

# Para a ponte que estiver rodando (primeiro o laco, para ele nao religar).
foreach ($alvo in @(@('cmd.exe', '*automatico-laco.bat*'), @('node.exe', '*ponte.mjs*'))) {
  Get-CimInstance Win32_Process -Filter "Name='$($alvo[0])'" |
    Where-Object { $_.CommandLine -like $alvo[1] } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}

if ($Acao -eq 'desligar') {
  if (Test-Path -LiteralPath $atalho) { Remove-Item -LiteralPath $atalho }
  Write-Host 'Pronto. A ponte nao liga mais com o Windows. Para usar, abra o iniciar.bat.'
  exit 0
}

$comando = "-NoProfile -WindowStyle Hidden -Command `"Start-Process cmd.exe -ArgumentList '/c automatico-laco.bat' -WindowStyle Hidden`""
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($atalho)
$s.TargetPath = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$s.Arguments = $comando
$s.WorkingDirectory = $PSScriptRoot
$s.WindowStyle = 7
$s.Description = 'Ponte do Nucleus (Estudos)'
$s.Save()
Start-Process -FilePath 'cmd.exe' -ArgumentList '/c automatico-laco.bat' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden

$porta = 8787
try { $c = Get-Content -Raw -LiteralPath 'dados\config.json' | ConvertFrom-Json; if ($c.porta) { $porta = $c.porta } } catch { }
Write-Host 'Ligando a ponte...'
$ok = $false
for ($i = 0; $i -lt 20 -and -not $ok; $i++) {
  Start-Sleep -Seconds 1
  try { $ok = (Invoke-RestMethod -Uri "http://127.0.0.1:$porta/saude" -TimeoutSec 2).ponte -eq 'nucleus' } catch { }
}
if ($ok) {
  Write-Host 'Pronto. A ponte esta ligada, sem janela, e vai ligar sozinha com o Windows.'
  Write-Host 'Pode fechar esta janela.'
} else {
  Write-Host 'O atalho foi criado, mas a ponte nao respondeu. Veja o motivo:'
  if (Test-Path -LiteralPath 'dados\ponte.log') { Get-Content -LiteralPath 'dados\ponte.log' -Tail 8 -Encoding UTF8 | Where-Object { $_ -notmatch '#|Chave:' } }
}
if (-not (Get-Command tailscale -ErrorAction SilentlyContinue)) { Write-Host 'Aviso: nao achei o Tailscale neste PC. Instale em https://tailscale.com/download' }
