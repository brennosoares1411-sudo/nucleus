# Mostra o que esta ligado e o que nao esta. So olha, nao muda nada. Nao mostra a chave.
Set-Location -LiteralPath $PSScriptRoot
function Linha($nome, $ok, $detalhe) { Write-Host ("[{0}] {1}{2}" -f $(if ($ok) { ' OK ' } else { 'FALTA' }), $nome, $(if ($detalhe) { ": $detalhe" })) }
function Fim($arq) { if (Test-Path -LiteralPath $arq) { Get-Content -LiteralPath $arq -Tail 6 -Encoding UTF8 | Where-Object { $_ -notmatch '#|Chave:' } | ForEach-Object { Write-Host "       $_" } } }

$nome = 'Ponte do Nucleus.lnk'
$atalho = Join-Path ([Environment]::GetFolderPath('Startup')) $nome
$tem = Test-Path -LiteralPath $atalho
Linha '1. Atalho para ligar com o Windows' $tem $(if (-not $tem) { 'rode o ligar-automatico.bat' })
if ($tem) {
  $pasta = (New-Object -ComObject WScript.Shell).CreateShortcut($atalho).WorkingDirectory
  Linha '2. Atalho aponta para esta pasta' ($pasta -eq $PSScriptRoot) $pasta
  $v = (Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\StartupFolder' -ErrorAction SilentlyContinue).$nome
  $bloqueado = $v -and ($v[0] % 2 -eq 1)
  Linha '3. Permitido nos Aplicativos de inicializacao' (-not $bloqueado) $(if ($bloqueado) { 'ligue em Gerenciador de Tarefas > Inicializar' })
}
$boot = (Get-CimInstance Win32_OperatingSystem).LastBootUpTime
$ini = Get-Item -LiteralPath 'dados\inicio.log' -ErrorAction SilentlyContinue
Linha '4. Partida automatica rodou depois que o PC ligou' ($ini -and $ini.LastWriteTime -gt $boot) "PC ligou $boot; partida $(if ($ini) { $ini.LastWriteTime } else { 'nunca' })"

$porta = 8787
try { $c = Get-Content -Raw -LiteralPath 'dados\config.json' | ConvertFrom-Json; if ($c.porta) { $porta = $c.porta } } catch { }
$ok = $false
try { $ok = (Invoke-RestMethod -Uri "http://127.0.0.1:$porta/saude" -TimeoutSec 4).ponte -eq 'nucleus' } catch { }
Linha '5. Ponte ligada neste PC' $ok
if (-not $ok) { Fim 'dados\ponte.log' }

$exe = Join-Path $env:ProgramFiles 'Tailscale\tailscale.exe'
if (-not (Test-Path -LiteralPath $exe)) { $exe = 'tailscale' }
$st = $null
try { $st = (& $exe status --json 2>$null | Out-String) | ConvertFrom-Json } catch { }
Linha '6. Tailscale conectado' ($st.BackendState -eq 'Running') $st.BackendState
if ($st.BackendState -eq 'Running') {
  $web = $false; $erro = ''
  try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $web = (Invoke-RestMethod -Uri "https://$($st.Self.DNSName.TrimEnd('.'))/saude" -TimeoutSec 20).ponte -eq 'nucleus'
  } catch { $erro = $_.Exception.Message }
  Linha '7. Endereco https chega na ponte' $web $erro
}
Write-Host ''
Write-Host 'Ultimas linhas do Tailscale na partida:'
Fim 'dados\tailscale.log'
