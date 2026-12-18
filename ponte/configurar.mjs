// Configura a ponte (uma vez por PC): chave, pasta de materiais e a conta do Telegram.
// Uso: configurar.bat. Pode rodar de novo para trocar a pasta ou entrar de novo no Telegram.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { arqSessao, gravarConfig, lerConfig, temSessao } from './comum.mjs';

const rl = createInterface({ input: process.stdin, output: process.stdout });
const limpar = (s) => s.trim().replace(/^["']+|["']+$/g, '').trim();
const perguntar = async (texto, atual) => limpar(await rl.question(atual ? `${texto} [Enter mantém: ${atual}]: ` : `${texto}: `)) || atual || '';

/** Acha a pasta do Trilhas a partir do que foi colado: a própria pasta, uma subpasta dela ou um arquivo de dentro. */
function acharTrilhas(caminho) {
  let d = resolve(caminho);
  for (let i = 0; i < 4; i++) {
    if (existsSync(join(d, 'telegram.env'))) return d;
    const cima = dirname(d);
    if (cima === d) break;
    d = cima;
  }
  return null;
}
const c = lerConfig() ?? {};
c.chave ??= randomBytes(24).toString('base64url');
c.porta ??= 8787;

console.log('Ponte do Nucleus: configuração\n');

// O app Trilhas já tem a conta do Telegram ligada: dá para aproveitar e não entrar de novo.
if (!c.apiId || !temSessao()) {
  console.log('Pasta do app Trilhas: a que tem iniciar.bat, entrar-telegram.bat e o arquivo telegram.env.');
  console.log('Dica: abra a pasta no Explorador, clique na barra de endereço, copie e cole aqui.');
  for (;;) {
    const colado = await perguntar('Pasta do Trilhas (Enter para pular e entrar no Telegram do zero)');
    if (!colado) break;
    const trilhas = acharTrilhas(colado);
    if (!trilhas) { console.log(`Não achei o telegram.env em "${colado}" nem nas pastas acima dela. Tente de novo.`); continue; }
    try {
      const env = parseEnv(readFileSync(join(trilhas, 'telegram.env'), 'utf8').replace(/^\uFEFF/, ''));
      if (!/^\d+$/.test(env.TG_API_ID ?? '') || !env.TG_API_HASH) throw new Error('o telegram.env não tem TG_API_ID e TG_API_HASH');
      c.apiId = env.TG_API_ID; c.apiHash = env.TG_API_HASH;
      try { c.pastaMateriais ||= JSON.parse(readFileSync(join(trilhas, 'config.json'), 'utf8')).pastaMateriais || ''; } catch { /* sem config no Trilhas */ }
      mkdirSync(dirname(arqSessao), { recursive: true });
      if (existsSync(join(trilhas, 'telegram.sessao'))) copyFileSync(join(trilhas, 'telegram.sessao'), arqSessao);
      console.log(temSessao() ? `Login do Telegram copiado do Trilhas (${trilhas}).` : 'Copiei o API ID; falta entrar no Telegram (abaixo).');
      break;
    } catch (e) { console.log(`Não consegui ler: ${e.message}. Tente de novo ou Enter para pular.`); }
  }
}
if (!c.apiId || !c.apiHash) {
  console.log('\nPara a ponte entrar no Telegram, ela precisa de um "API ID" seu (grátis):');
  console.log('  1. Abra https://my.telegram.org e entre com o seu número.');
  console.log('  2. Clique em "API development tools" e crie um app (nome e descrição quaisquer).');
  console.log('  3. Copie o "App api_id" e o "App api_hash".\n');
  c.apiId = await perguntar('App api_id', c.apiId);
  c.apiHash = await perguntar('App api_hash', c.apiHash);
}
console.log('\nPasta dos PDFs e áudios: a mesma que o Trilhas usa (a que tem as subpastas das especialidades).');
for (;;) {
  const m = await perguntar('Pasta dos materiais (Enter para nenhuma)', c.pastaMateriais);
  if (!m || existsSync(m)) { c.pastaMateriais = m ? resolve(m) : ''; break; }
  console.log(`A pasta "${m}" não existe neste PC. Confira o caminho e cole de novo.`);
  c.pastaMateriais = '';
}
gravarConfig(c);

if (!temSessao()) {
  console.log('\nAgora o login no Telegram (só neste PC; a sessão fica em ponte\\dados e nunca vai para a internet).');
  const { default: tg } = await import('telegram');
  const { default: sessoes } = await import('telegram/sessions/index.js');
  const cli = new tg.TelegramClient(new sessoes.StringSession(''), Number(c.apiId), c.apiHash, { connectionRetries: 5, useWSS: true });
  cli.setLogLevel('error');
  await cli.start({
    phoneNumber: () => rl.question('Seu telefone com +55 (ex.: +5511987654321): '),
    phoneCode: () => rl.question('Código que chegou no Telegram: '),
    password: () => rl.question('Senha de verificação em duas etapas do Telegram: '),
    onError: (e) => console.log('Erro:', e.message),
  });
  writeFileSync(arqSessao, cli.session.save());
  await cli.disconnect();
  console.log('Entrou! Sessão salva neste PC.');
}
rl.close();
console.log('\nPronto. Agora dois cliques em iniciar.bat.');
process.exit(0);
