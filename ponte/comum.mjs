// Peças da ponte: configuração (ponte/dados, só neste PC) e a conexão com o Telegram.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const raiz = dirname(fileURLToPath(import.meta.url));
export const pastaDados = join(raiz, 'dados');
const arqConfig = join(pastaDados, 'config.json');
export const arqSessao = join(pastaDados, 'telegram.sessao');
export const arqDeposito = join(pastaDados, 'deposito.json');

export const lerConfig = () => { try { return JSON.parse(readFileSync(arqConfig, 'utf8')); } catch { return null; } };
export function gravarConfig(c) { mkdirSync(pastaDados, { recursive: true }); writeFileSync(arqConfig, JSON.stringify(c, null, 1)); }
export const lerDeposito = () => { try { return JSON.parse(readFileSync(arqDeposito, 'utf8')); } catch { return { canal: null, arquivos: {} }; } };
export function gravarDeposito(d) { mkdirSync(pastaDados, { recursive: true }); writeFileSync(arqDeposito + '.tmp', JSON.stringify(d)); renameSync(arqDeposito + '.tmp', arqDeposito); }
export const temSessao = () => existsSync(arqSessao) && readFileSync(arqSessao, 'utf8').trim().length > 0;

let pronto;
/** Uma conexão só com o Telegram, aberta no primeiro pedido. A sessão fica em dados/telegram.sessao (dá acesso à conta: não compartilhe). */
export const conectar = () =>
  (pronto ??= (async () => {
    const c = lerConfig();
    if (!c?.apiId || !c?.apiHash || !temSessao()) throw new Error('Telegram não configurado: rode configurar.bat.');
    const { default: tg } = await import('telegram');
    const { default: sessoes } = await import('telegram/sessions/index.js');
    const cli = new tg.TelegramClient(new sessoes.StringSession(readFileSync(arqSessao, 'utf8').trim()), Number(c.apiId), c.apiHash, { connectionRetries: 5, useWSS: true });
    cli.setLogLevel('error');
    await cli.connect();
    await cli.getDialogs({}); // a sessão em texto não guarda os canais; isso os carrega
    return cli;
  })().catch((e) => { pronto = undefined; throw e; }));

export const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
