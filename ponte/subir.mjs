// Sobe uma pasta de PDFs e áudios para um canal privado seu no Telegram (o "depósito").
// Depois, se o arquivo não estiver no PC, a ponte busca no canal. Pode parar (feche a janela) e continuar depois: não repete.
// Uso: subir-pasta.bat. Vai devagar de propósito: o Telegram limita contas que enviam muito rápido.
import { readdirSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { conectar, espera, gravarDeposito, lerConfig, lerDeposito } from './comum.mjs';

const ACEITOS = new Set(['.pdf', '.mp3', '.m4a', '.aac', '.ogg', '.wav']);
const LIMITE = 2000 * 1024 * 1024; // o Telegram aceita até 2 GB por arquivo
const rl = createInterface({ input: process.stdin, output: process.stdout });
const config = lerConfig();
const dep = lerDeposito();

const pasta = (await rl.question(`Pasta para subir [Enter: ${config?.pastaMateriais || 'nenhuma'}]: `)).trim().replace(/^"|"$/g, '') || config?.pastaMateriais;
if (!pasta) { console.log('Diga a pasta.'); process.exit(1); }
const cli = await conectar();
if (!dep.canal) {
  console.log('\nCrie no Telegram um canal privado só seu (ex.: "Nucleus depósito") e escolha ele aqui.');
  const ds = (await cli.getDialogs({})).filter((d) => d.isChannel && !d.isGroup);
  ds.forEach((d, i) => console.log(`  ${i + 1}. ${d.title}`));
  const n = Number(await rl.question('Número do canal-depósito: '));
  if (!ds[n - 1]) { console.log('Número inválido.'); process.exit(1); }
  dep.canal = String(ds[n - 1].id);
  gravarDeposito(dep);
}
rl.close();

// O caminho relativo à pasta de materiais é a chave: é o mesmo que o Nucleus guardou ao importar do Trilhas.
const base = config?.pastaMateriais || pasta;
const todos = [];
const andar = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); const s = statSync(p); if (s.isDirectory()) andar(p); else if (ACEITOS.has(extname(n).toLowerCase())) todos.push({ p, tam: s.size }); } };
andar(pasta);
const faltam = todos.map((x) => ({ ...x, rel: relative(base, x.p).replace(/\\/g, '/') })).filter((x) => !x.rel.startsWith('..') && !dep.arquivos[x.rel]);
console.log(`\n${todos.length} arquivos na pasta; ${todos.length - faltam.length} já no canal; ${faltam.length} para subir.\n`);

let feitos = 0;
for (const x of faltam) {
  if (x.tam > LIMITE) { console.log(`Pulei (maior que 2 GB): ${x.rel}`); continue; }
  for (let tentativa = 1; ; tentativa++) {
    try {
      const msg = await cli.sendFile(BigInt(dep.canal), { file: x.p, caption: x.rel.slice(0, 1000), forceDocument: true, workers: 1 });
      dep.arquivos[x.rel] = msg.id;
      gravarDeposito(dep);
      console.log(`${++feitos}/${faltam.length}  ${x.rel}`);
      break;
    } catch (e) {
      const s = Number(e.seconds) || 0; // FloodWait: o Telegram diz quanto esperar
      if (s && tentativa < 5) { console.log(`O Telegram pediu para esperar ${s} s...`); await espera((s + 5) * 1000); continue; }
      console.log(`Falhou: ${x.rel} (${e.message ?? e}). Sigo com os outros; rode de novo depois.`);
      break;
    }
  }
  await espera(3000);
}
console.log('\nPronto. Rode de novo quando puser arquivos novos na pasta.');
process.exit(0);
