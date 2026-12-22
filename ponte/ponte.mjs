// Ponte do PC para o Estudos do Nucleus. Uso: iniciar.bat (ou node ponte.mjs).
// Escuta só neste PC (127.0.0.1); o Tailscale ("tailscale serve") leva até ela com https, só para os seus aparelhos.
// Todo pedido (menos /saude) precisa da chave que aparece ao iniciar.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { execFile } from 'node:child_process';
import { timingSafeEqual } from 'node:crypto';
import { conectar, lerConfig, lerDeposito, temSessao } from './comum.mjs';

const VERSAO = 1;
const config = lerConfig();
if (!config?.chave) {
  console.log('A ponte ainda não foi configurada. Rode configurar.bat primeiro.');
  process.exit(1);
}
const porta = Number(config.porta) || 8787;
const TIPOS = { '.pdf': 'application/pdf', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.mp4': 'video/mp4' };

const chaveOk = (k) => {
  const a = Buffer.from(String(k ?? '')), b = Buffer.from(config.chave);
  return a.length === b.length && timingSafeEqual(a, b);
};
function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Range');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges');
}
const json = (res, codigo, obj) => { res.statusCode = codigo; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); };
/** Range "bytes=ini-fim" (ou nada) para um arquivo de tam bytes. */
function faixa(req, tam) {
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? '');
  if (!m) return { ini: 0, fim: tam - 1, parcial: false };
  if (!m[1] && m[2]) return { ini: Math.max(0, tam - Number(m[2])), fim: tam - 1, parcial: true }; // "bytes=-500": os últimos 500
  return { ini: m[1] ? Number(m[1]) : 0, fim: m[2] ? Math.min(Number(m[2]), tam - 1) : tam - 1, parcial: true };
}
function cabecalhos(res, tipo, tam, f) {
  res.statusCode = f.parcial ? 206 : 200;
  res.setHeader('Content-Type', tipo);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Length', f.fim - f.ini + 1);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  if (f.parcial) res.setHeader('Content-Range', `bytes ${f.ini}-${f.fim}/${tam}`);
}

// ---------- Telegram ----------
// A referência do arquivo expira; a mensagem é buscada de novo a cada 30 min.
const cache = new Map();
async function mensagem(canal, id) {
  const k = `${canal}/${id}`;
  const c = cache.get(k);
  if (c && Date.now() - c.quando < 30 * 60e3) return c.msg;
  const [msg] = await (await conectar()).getMessages(BigInt(canal), { ids: [Number(id)] });
  cache.set(k, { msg, quando: Date.now() });
  return msg;
}
const BLOCO = 512 * 1024; // pedaços que o Telegram aceita (divide 1 MB)
/** O vídeo (ou o PDF/áudio) de uma mensagem, em pedaços: o player pede só a parte que vai tocar. */
async function servirTelegram(req, res, canal, id) {
  const msg = await mensagem(canal, id);
  const doc = msg?.document;
  if (!doc) return json(res, 404, { erro: 'Mensagem sem arquivo.' });
  const tam = Number(doc.size);
  const f = faixa(req, tam);
  cabecalhos(res, doc.mimeType || 'application/octet-stream', tam, f);
  if (req.method === 'HEAD') return res.end();
  let fechou = false;
  res.on('close', () => { fechou = true; });
  const { default: bigInt } = await import('big-integer');
  let pos = f.ini - (f.ini % BLOCO);
  for await (const parte of (await conectar()).iterDownload({ file: msg.media, offset: bigInt(pos), requestSize: BLOCO })) {
    if (fechou) break; // pulou para outro ponto ou fechou a aula
    const de = Math.max(0, f.ini - pos), ate = Math.min(parte.length, f.fim + 1 - pos);
    if (ate > de && !res.write(parte.subarray(de, ate))) await new Promise((ok) => { res.once('drain', ok); res.once('close', ok); });
    pos += parte.length;
    if (pos > f.fim) break;
  }
  res.end();
}

// ---------- Pasta de materiais ----------
/** Arquivo da pasta de materiais (nunca fora dela); se não estiver no PC, procura no canal-depósito (subir.bat). */
async function servirArquivo(req, res, caminho) {
  const rel = String(caminho ?? '').replace(/\\/g, '/').replace(/^\/+/, '');
  const tipo = TIPOS[extname(rel).toLowerCase()];
  if (!rel || !tipo) return json(res, 404, { erro: 'Tipo de arquivo não servido.' });
  if (config.pastaMateriais) {
    const base = resolve(config.pastaMateriais);
    const alvo = resolve(base, rel);
    if (alvo.startsWith(base + sep) && existsSync(alvo) && statSync(alvo).isFile()) {
      const tam = statSync(alvo).size, f = faixa(req, tam);
      cabecalhos(res, tipo, tam, f);
      if (req.method === 'HEAD') return res.end();
      createReadStream(alvo, { start: f.ini, end: f.fim }).pipe(res);
      return;
    }
  }
  const dep = lerDeposito();
  const msg = dep.canal && dep.arquivos[rel];
  if (msg) return servirTelegram(req, res, dep.canal, msg);
  return json(res, 404, { erro: 'Arquivo não achado na pasta nem no canal-depósito.' });
}

// ---------- Canais (para indexar curso novo no Nucleus) ----------
async function canais() {
  const ds = await (await conectar()).getDialogs({});
  return ds.filter((d) => d.isChannel || d.isGroup).map((d) => ({ id: String(d.id), titulo: d.title ?? '' }));
}
/** As mensagens do canal, da primeira à última, só o que o Nucleus precisa para montar as aulas. */
async function mensagens(canal, max) {
  const out = [];
  for await (const m of (await conectar()).iterMessages(BigInt(canal), { reverse: true, ...(max ? { limit: max } : {}) })) {
    const doc = m.document;
    out.push({
      id: m.id, leg: (m.message ?? '').slice(0, 4000), foto: Boolean(m.photo), video: Boolean(m.video),
      arquivo: doc?.attributes?.find((a) => a.fileName)?.fileName ?? '', mime: doc?.mimeType ?? '',
      dur: doc?.attributes?.find((a) => a.duration)?.duration ?? null, tam: doc ? Number(doc.size) : null,
    });
  }
  return out;
}

createServer(async (req, res) => {
  cors(res);
  const url = new URL(req.url ?? '/', 'http://ponte');
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    res.statusCode = 204;
    return res.end();
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { erro: 'Só leitura.' });
  try {
    if (url.pathname === '/saude') return json(res, 200, { ponte: 'nucleus', versao: VERSAO, chave: chaveOk(url.searchParams.get('k')), telegram: temSessao(), pasta: Boolean(config.pastaMateriais && existsSync(config.pastaMateriais)), deposito: Object.keys(lerDeposito().arquivos).length });
    if (!chaveOk(url.searchParams.get('k'))) return json(res, 401, { erro: 'Chave errada. Cole de novo o código de ligação no Nucleus.' });
    const tg = /^\/tg\/(-?\d{1,20})\/(\d{1,12})$/.exec(url.pathname);
    if (tg) return await servirTelegram(req, res, tg[1], tg[2]);
    if (url.pathname === '/arq') return await servirArquivo(req, res, url.searchParams.get('c'));
    if (url.pathname === '/canais') return json(res, 200, { canais: await canais() });
    if (url.pathname === '/mensagens' && /^-?\d{1,20}$/.test(url.searchParams.get('canal') ?? '')) {
      const max = Math.min(Number(url.searchParams.get('max')) || 0, 100000);
      return json(res, 200, { mensagens: await mensagens(url.searchParams.get('canal'), max) });
    }
    return json(res, 404, { erro: 'Endereço desconhecido.' });
  } catch (e) {
    console.log('Erro:', e.message ?? e);
    if (res.headersSent) return res.end();
    return json(res, 500, { erro: String(e.message ?? e) });
  }
}).on('error', (e) => {
  console.log(e.code === 'EADDRINUSE' ? 'A ponte já está ligada neste PC (talvez sem janela, pelo ligar-automatico.bat). Pode fechar esta janela.' : `A ponte não ligou: ${e.message}`);
  process.exit(1);
}).listen(porta, '127.0.0.1', () => {
  console.log(`Ponte do Nucleus ligada (porta ${porta}).`);
  console.log(config.pastaMateriais ? `Pasta de materiais: ${config.pastaMateriais}` : 'Sem pasta de materiais (rode configurar.bat para escolher).');
  // O endereço https vem do Tailscale; o código de ligação junta endereço e chave para colar no Nucleus.
  execFile('tailscale', ['status', '--json'], { windowsHide: true }, (erro, saida) => {
    let nome = null;
    try { nome = JSON.parse(saida).Self.DNSName.replace(/\.$/, ''); } catch {}
    console.log('');
    if (erro || !nome) {
      console.log('Não achei o Tailscale. Instale e entre na sua conta (veja "Como funciona" no Nucleus).');
      console.log(`Chave: ${config.chave}`);
    } else {
      console.log('Código de ligação (cole no Nucleus, em Estudos > Ponte, uma vez só):');
      console.log(`  https://${nome}#${config.chave}`);
    }
    console.log('\nDeixe esta janela aberta enquanto estuda. Para desligar, feche a janela.');
  });
});
