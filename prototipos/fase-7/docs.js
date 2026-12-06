// Fase 7 · Documentos: dados fictícios (números inventados). Hoje: 9 dez 2026. Avisos padrão: 60, 30 e 7 dias.
const CATS = ['Identidade', 'Moradia', 'Trabalho', 'Estudos', 'Saúde', 'Garantias'];
const DOCS = [
  { id: 1, t: 'RG', cat: 'Identidade', num: '12.345.678-9', venc: null, arq: true, carteira: 'id', cor: '#5b8cff' },
  { id: 2, t: 'CPF', cat: 'Identidade', num: '123.456.789-09', venc: null, arq: true, carteira: 'id', cor: '#2dd2bf' },
  { id: 3, t: 'CNH', cat: 'Identidade', num: '01234567890', venc: d(1, 18, 2027), arq: true, carteira: 'id', cor: '#34d27f' },
  { id: 4, t: 'Passaporte', cat: 'Identidade', num: 'FX123456', venc: d(8, 3, 2031), arq: true, carteira: 'id', cor: '#d38bff' },
  { id: 5, t: 'Cartão do plano de saúde', cat: 'Saúde', num: '0 000 000000 00 0', venc: d(12, 31, 2026), arq: false, carteira: 'cartao', cor: '#ff6d4d' },
  { id: 6, t: 'Cartão de vacinação', cat: 'Saúde', num: null, venc: null, arq: true, carteira: null },
  { id: 7, t: 'Contrato de aluguel', cat: 'Moradia', num: 'Contrato 4471', venc: d(3, 10, 2027), arq: true, carteira: null },
  { id: 8, t: 'Seguro-fiança', cat: 'Moradia', num: 'AP-998821', venc: d(2, 14, 2027), arq: false, carteira: null },
  { id: 9, t: 'Carteira de trabalho digital', cat: 'Trabalho', num: '123.45678.90-1', venc: null, arq: true, carteira: null },
  { id: 10, t: 'Diploma', cat: 'Estudos', num: 'Reg. 55120', venc: null, arq: true, carteira: null },
  { id: 11, t: 'Garantia da geladeira', cat: 'Garantias', num: 'NF 88231', venc: d(12, 28, 2026), arq: true, carteira: null },
  { id: 12, t: 'Garantia do notebook', cat: 'Garantias', num: 'NF 90417', venc: d(6, 2, 2027), arq: true, carteira: null },
  { id: 13, t: 'Exame de vista (receita)', cat: 'Saúde', num: null, venc: d(12, 14, 2026), arq: true, carteira: null },
];
const AVISOS = [60, 30, 7];
const dias = x => Math.round((x - HOJE) / 864e5);
const urg = x => { const n = dias(x); return n < 0 ? 'vencido' : n <= 7 ? 'u7' : n <= 30 ? 'u30' : n <= 60 ? 'u60' : 'ok'; };
const quando = x => { const n = dias(x); return n < 0 ? `venceu há ${-n} dias` : n === 0 ? 'vence hoje' : n === 1 ? 'vence amanhã' : n <= 90 ? `em ${n} dias` : `em ${Math.round(n / 30)} meses`; };
const docs = id => DOCS.find(x => x.id === +id);
const comVenc = () => DOCS.filter(x => x.venc).sort((a, b) => a.venc - b.venc);
const dataCompleta = x => `${x.getDate()} ${MESES[x.getMonth()]} ${x.getFullYear()}`;
const pilula = x => x.venc ? `<span class="pil ${urg(x.venc)}">${quando(x.venc)}</span>` : '';
function abrirDoc(id) {
  const x = docs(id);
  abrir(x.t, `<p style="color:var(--suave)">${x.cat}</p>
    ${x.num ? `<button class="num-g" data-copiar="${x.num}"><small>Número · toque para copiar</small><b>${x.num}</b>${ic('copy')}</button>` : ''}
    ${x.venc ? `<div class="rotulo-d">Vencimento</div><b style="font-size:20px">${dataCompleta(x.venc)}</b> ${pilula(x)}<div class="rotulo-d">Avisos</div><div class="chips">${AVISOS.map(a => `<span class="chip">${a} dias antes</span>`).join('')}</div>` : '<p class="credito">Sem vencimento.</p>'}
    <div class="rotulo-d">Arquivo</div>${x.arq ? `<div class="acoes" style="margin-top:0"><button class="botao" data-aviso="Abriria o arquivo no Google Drive">${ic('folder-open')} Abrir no Drive</button><button class="botao secundario" data-aviso="Abriria a folha de compartilhar do iPhone">${ic('share')} Compartilhar</button></div>` : `<div class="livre">Só os dados, sem arquivo.</div><div class="acoes"><button class="botao secundario" data-aviso="Abriria a câmera / Arquivos">${ic('scan-line')} Digitalizar e guardar no Drive</button></div>`}`);
}
function novoDoc() {
  abrir('Novo documento', `<label class="campo-t">Nome<input value="" placeholder="Ex.: Título de eleitor"></label><label class="campo-t">Número (opcional)<input placeholder="Toque para copiar depois"></label><label class="campo-t">Vencimento (opcional)<input type="date"></label>
    <div class="rotulo-d">Categoria</div><div class="chips">${CATS.map((c, i) => `<span class="chip" ${i ? '' : 'style="background:var(--mundo);color:#000"'}>${c}</span>`).join('')}<span class="chip falta">+ nova</span></div>
    <div class="rotulo-d">Arquivo</div><div class="acoes" style="margin-top:0"><button class="botao secundario" data-aviso="iPhone: tira foto ou escolhe em Arquivos">${ic('camera')} Foto ou arquivo</button><button class="botao secundario" data-aviso="Atalho do iOS: Digitalizar documentos → Drive">${ic('scan-line')} Digitalizar (Atalho)</button></div>
    <p class="credito">O arquivo vai para a pasta “Nucleus documentos” no seu Drive; o app guarda só os dados e o link.</p>`);
}
CLIQUES.push(t => { const x = t.closest('[data-doc]'); if (x) { abrirDoc(x.dataset.doc); return true; } const c = t.closest('[data-copiar]'); if (c) { copiar(c.dataset.copiar); return true; } });
