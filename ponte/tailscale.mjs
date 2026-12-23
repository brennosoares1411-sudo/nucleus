// Chamado pelo automatico-laco.bat quando o Windows liga: espera o Tailscale acordar, conecta se estiver parado
// e aponta o https para a ponte. Tenta por uns 10 minutos e termina; depois disso não mexe mais no Tailscale.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { espera, lerConfig } from './comum.mjs';

const instalado = join(process.env.ProgramFiles ?? '', 'Tailscale', 'tailscale.exe');
const exe = existsSync(instalado) ? instalado : 'tailscale';
const rodar = (...args) => new Promise((ok) => {
  const p = execFile(exe, args, { windowsHide: true, timeout: 20000 }, (erro, saida, falha) => ok({ certo: !erro, saida, falha: String(falha || saida || erro?.message || '').trim().slice(0, 400) }));
  p.stdin?.end();
});
const dizer = (t) => console.log(`${new Date().toLocaleString('pt-BR')} ${t}`);
const pausa = Number(process.env.PONTE_PAUSA_MS) || 15000;

for (let i = 0; i < 40; i++) {
  if (i) await espera(pausa);
  const s = await rodar('status', '--json');
  let estado = null;
  try { estado = JSON.parse(s.saida).BackendState; } catch { /* o serviço ainda não respondeu */ }
  dizer(`Tailscale: ${estado ?? `sem resposta (${s.falha})`}`);
  if (estado === 'Stopped') { const u = await rodar('up'); dizer(u.certo ? 'Conectei o Tailscale.' : `Não conectou: ${u.falha}`); continue; }
  if (estado === 'NeedsLogin') { dizer('Falta entrar na conta do Tailscale neste PC.'); continue; }
  if (estado !== 'Running') continue;
  const r = await rodar('serve', '--bg', String(Number(lerConfig()?.porta) || 8787));
  if (r.certo) { dizer('Endereço https ligado à ponte.'); break; }
  dizer(`O "tailscale serve" falhou: ${r.falha}`);
}
