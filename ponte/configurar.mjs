// Configura a ponte (uma vez por PC): chave, pasta de materiais e a conta do Telegram.
// Uso: configurar.bat. Pode rodar de novo para trocar a pasta ou entrar de novo no Telegram.
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { arqSessao, gravarConfig, lerConfig, temSessao } from './comum.mjs';

const rl = createInterface({ input: process.stdin, output: process.stdout });
const perguntar = async (texto, atual) => (await rl.question(atual ? `${texto} [Enter mantém: ${atual}]: ` : `${texto}: `)).trim().replace(/^"|"$/g, '') || atual || '';
const c = lerConfig() ?? {};
c.chave ??= randomBytes(24).toString('base64url');
c.porta ??= 8787;

console.log('Ponte do Nucleus: configuração\n');

// O app Trilhas já tem a conta do Telegram ligada: dá para aproveitar e não entrar de novo.
if (!c.apiId || !temSessao()) {
  const trilhas = await perguntar('Pasta do app Trilhas neste PC, para aproveitar o login do Telegram (Enter para pular)');
  if (trilhas && existsSync(join(trilhas, 'telegram.env'))) {
    const env = Object.fromEntries(readFileSync(join(trilhas, 'telegram.env'), 'utf8').split(/\r?\n/).map((l) => l.split('=').map((x) => x.trim())).filter((p) => p.length >= 2));
    c.apiId = env.TG_API_ID; c.apiHash = env.TG_API_HASH;
    if (existsSync(join(trilhas, 'telegram.sessao'))) copyFileSync(join(trilhas, 'telegram.sessao'), arqSessao);
    console.log(temSessao() ? 'Login do Telegram copiado do Trilhas.' : 'Copiei o API ID; falta entrar no Telegram (abaixo).');
  } else if (trilhas) console.log('Não achei telegram.env nessa pasta; vamos fazer do zero.');
}
if (!c.apiId || !c.apiHash) {
  console.log('\nPara a ponte entrar no Telegram, ela precisa de um "API ID" seu (grátis):');
  console.log('  1. Abra https://my.telegram.org e entre com o seu número.');
  console.log('  2. Clique em "API development tools" e crie um app (nome e descrição quaisquer).');
  console.log('  3. Copie o "App api_id" e o "App api_hash".\n');
  c.apiId = await perguntar('App api_id', c.apiId);
  c.apiHash = await perguntar('App api_hash', c.apiHash);
}
c.pastaMateriais = await perguntar('\nPasta dos PDFs e áudios dos cursos (a mesma do Trilhas; Enter para nenhuma)', c.pastaMateriais);
if (c.pastaMateriais && !existsSync(c.pastaMateriais)) console.log('Aviso: essa pasta não existe agora. Confira o caminho.');
gravarConfig(c);

if (!temSessao()) {
  console.log('\nAgora o login no Telegram (só neste PC; a sessão fica em ponte\\dados e nunca vai para a internet).');
  const { default: tg } = await import('telegram');
  const { default: sessoes } = await import('telegram/sessions/index.js');
  const cli = new tg.TelegramClient(new sessoes.StringSession(''), Number(c.apiId), c.apiHash, { connectionRetries: 5 });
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
