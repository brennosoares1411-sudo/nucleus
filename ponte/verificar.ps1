# Mostra o que esta ligado e o que nao esta. So olha, nao muda nada. Nao mostra a chave.
Set-Location -LiteralPath $PSScriptRoot
function Linha($nome, $ok, $detalhe) { Write-Host ("[{0}] {1}{2}" -f $(if ($ok) { ' OK ' } else { 'FALTA' }), $nome, $(if ($detalhe) { ": $detalhe" })) }
function Fim($arq) { if (Test-Path -LiteralPath $arq) { Get-Content -LiteralPath $arq -Tail 6 -Encoding UTF8 | Where-Object { $_ -notmatch '#|Chave:' } | ForEach-Object { Write-Host "       $_" } } }

$nome = 'Ponte do Nucleus.lnk'
$inicializar = [Environment]::GetFolderPath('Startup')
$atalho = if ($inicializar) { Join-Path $inicializar $nome }
$temAtalho = $atalho -and (Test-Path -LiteralPath $atalho)
$linha = (Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -ErrorAction SilentlyContinue).'Ponte do Nucleus'
$tem = $temAtalho -or $linha
Linha '1. Partida com o Windows configurada' $tem $(if ($temAtalho) { 'pela pasta Inicializar' } elseif ($linha) { 'pelo registro de inicio' } else { 'rode o ligar-automatico.bat' })
if ($tem) {
  if ($temAtalho) {
    $pasta = (New-Object -ComObject WScript.Shell).CreateShortcut($atalho).WorkingDirectory
    $chave = 'StartupFolder'; $item = $nome
  } else {
    $pasta = if ($linha -match "-WorkingDirectory '(.+)' -WindowStyle") { $Matches[1].Replace("''", "'") }
    $chave = 'Run'; $item = 'Ponte do Nucleus'
  }
  Linha '2. Partida aponta para esta pasta' ($pasta -eq $PSScriptRoot) $pasta
  $v = (Get-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\$chave" -ErrorAction SilentlyContinue).$item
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
