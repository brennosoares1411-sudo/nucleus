// Fase 4 · base comum dos protótipos do Guarda-roupa. Carregar ANTES de ../comum.js.
// Cada HTML define D.armario (a metáfora: 2D ou 3D) e pode sobrescrever as outras telas.
// ponytail: protótipo descartável, dados fictícios. A regra real (sugestão, números, doar/vender) vai para lib/ com teste.

const HOJE = new Date(2026, 11, 9); // quarta, 9 de dezembro de 2026
const dt = (m, d, a = 2026) => new Date(a, m, d);
const dias = d => d ? Math.round((HOJE - d) / 864e5) : null;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SEMANA_N = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const dm = d => `${d.getDate()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
const haQuanto = d => { const n = dias(d); return n == null ? 'nunca usada' : n === 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`; };

// ---------- Desenho das peças (no app real é a foto sem fundo) ----------
const FORMAS = {
  camiseta: c => `<path d="M30 14 42 9q8 7 16 0l12 5 18 16-10 11-8-6v57H30V35l-8 6-10-11z" fill="${c}"/>`,
  polo: c => `<path d="M30 14 42 9l8 10 8-10 12 5 18 16-10 11-8-6v57H30V35l-8 6-10-11z" fill="${c}"/><path d="M42 9l8 10 8-10M50 19v12" fill="none" stroke="#0004" stroke-width="2"/>`,
  camisa: c => `<path d="M33 10 44 6l6 9 6-9 11 4 16 20 6 42-10 2-8-32v54H29V42l-8 32-10-2 6-42z" fill="${c}"/><path d="M50 15v79M44 6l6 9 6-9" fill="none" stroke="#0004" stroke-width="2"/><g fill="#0004"><circle cx="50" cy="32" r="1.6"/><circle cx="50" cy="48" r="1.6"/><circle cx="50" cy="64" r="1.6"/></g>`,
  moletom: c => `<path d="M33 14q4-12 17-12t17 12l16 16 7 44-10 2-9-34v52H29V42l-9 34-10-2 7-44z" fill="${c}"/><path d="M38 14q12 12 24 0M38 66h24v14H38z" fill="none" stroke="#0004" stroke-width="2"/>`,
  jaqueta: c => `<path d="M33 8 44 5l6 6 6-6 11 3 16 22 6 44-10 2-8-34v52H29V40l-8 34-10-2 6-44z" fill="${c}"/><path d="M50 11v83M44 5l-4 14 10-8 10 8-4-14M34 62h9M57 62h9" fill="none" stroke="#0005" stroke-width="2"/>`,
  calca: c => `<path d="M28 6h44l5 90H56L50 36l-6 60H23z" fill="${c}"/><path d="M28 13h44M50 13v20" fill="none" stroke="#0004" stroke-width="2"/>`,
  bermuda: c => `<path d="M26 12h48l7 54-25 2-6-32-6 32-25-2z" fill="${c}"/><path d="M26 19h48M50 19v16" fill="none" stroke="#0004" stroke-width="2"/>`,
  tenis: c => `<path d="M8 64q1-20 16-20l18-4q8 12 24 12l18 4q10 4 8 16H8z" fill="${c}"/><path d="M6 72h88v7q0 3-3 3H9q-3 0-3-3z" fill="#f2f2f2" stroke="#0003"/><path d="M40 46l6 8M46 44l6 8M52 46l6 6" stroke="#0005" stroke-width="2"/>`,
  sapato: c => `<path d="M8 66q2-16 18-16h16q12 8 30 8 16 0 20 10v6H8z" fill="${c}"/><path d="M8 74h86v4H8z" fill="#2a1d15"/>`,
  bone: c => `<path d="M18 64q0-38 32-38t32 38z" fill="${c}"/><path d="M76 60q14 0 22 8-12 4-26 2z" fill="${c}" stroke="#0004"/><circle cx="50" cy="27" r="3" fill="#0004"/>`,
  relogio: c => `<rect x="40" y="6" width="20" height="88" rx="6" fill="${c}"/><circle cx="50" cy="50" r="17" fill="#f4f4f4" stroke="${c}" stroke-width="6"/><path d="M50 50V40M50 50l7 4" stroke="#222" stroke-width="2.5" stroke-linecap="round"/>`,
  cinto: c => `<rect x="6" y="40" width="88" height="18" rx="4" fill="${c}"/><rect x="12" y="36" width="20" height="26" rx="3" fill="none" stroke="#c9a24a" stroke-width="4"/>`,
  oculos: c => `<circle cx="30" cy="54" r="15" fill="#222c" stroke="${c}" stroke-width="5"/><circle cx="70" cy="54" r="15" fill="#222c" stroke="${c}" stroke-width="5"/><path d="M45 52q5-5 10 0M15 50 6 40M85 50l9-10" fill="none" stroke="${c}" stroke-width="4"/>`,
  perfume: c => `<rect x="24" y="34" width="52" height="58" rx="10" fill="${c}" fill-opacity=".85"/><rect x="40" y="18" width="20" height="16" rx="3" fill="#bfa25a"/><rect x="34" y="52" width="32" height="18" rx="3" fill="#fff8"/>`,
};
const peca = (p, cls = '') => `<svg class="pc ${cls}" viewBox="0 0 100 100" aria-hidden="true"><g stroke="#0003" stroke-width="1.2">${FORMAS[p.tipo](p.cor)}</g></svg>`;

// ---------- Armário real (foto de 05/12): em cima 3 pares de portas; embaixo porta dupla, 4 gavetas, porta dupla ----------
// ponytail: o que tem dentro de cada parte é palpite; o usuário corrige e fica fixo no código.
const COMP = [
  { id: 'cab1', nome: 'Cabideiro da esquerda', curto: 'Cabideiro 1', zona: 'alto', col: 0, tipo: 'cabide', icone: 'shirt', dica: 'camisas e polos' },
  { id: 'prat', nome: 'Prateleiras do meio', curto: 'Prateleiras', zona: 'alto', col: 1, tipo: 'prateleira', icone: 'layers', dica: 'camisetas e moletons dobrados' },
  { id: 'cab2', nome: 'Cabideiro da direita', curto: 'Cabideiro 2', zona: 'alto', col: 2, tipo: 'cabide', icone: 'shirt', dica: 'calças e jaquetas' },
  { id: 'sapat', nome: 'Sapateira', curto: 'Sapateira', zona: 'baixo', col: 0, tipo: 'sapateira', icone: 'footprints', dica: 'calçados' },
  { id: 'gav1', nome: 'Gaveta 1', curto: 'Gaveta 1', zona: 'gaveta', n: 1, tipo: 'gaveta', icone: 'watch', dica: 'relógios, cintos e óculos' },
  { id: 'gav2', nome: 'Gaveta 2', curto: 'Gaveta 2', zona: 'gaveta', n: 2, tipo: 'gaveta', icone: 'rectangle-horizontal', dica: 'bermudas' },
  { id: 'gav3', nome: 'Gaveta 3', curto: 'Gaveta 3', zona: 'gaveta', n: 3, tipo: 'gaveta', icone: 'dumbbell', dica: 'roupa de treino' },
  { id: 'gav4', nome: 'Gaveta 4', curto: 'Gaveta 4', zona: 'gaveta', n: 4, tipo: 'gaveta', icone: 'moon', dica: 'meias, cuecas, pijamas (não catalogadas)' },
  { id: 'perf', nome: 'Porta de baixo da direita', curto: 'Perfumes', zona: 'baixo', col: 2, tipo: 'prateleira', icone: 'spray-can', dica: 'perfumes e bonés' },
];
const compDe = id => COMP.find(c => c.id === id);

const CATS = { roupas: 'Roupas', calcados: 'Calçados', acessorios: 'Acessórios', perfumes: 'Perfumes' };
const OCASIOES = ['Casual', 'Trabalho', 'Sair', 'Treino', 'Evento'];
const ESTACOES = ['Calor', 'Meia-estação', 'Frio'];
const TIPOS = { camiseta: 'Camiseta', polo: 'Polo', camisa: 'Camisa', moletom: 'Moletom', jaqueta: 'Jaqueta', calca: 'Calça', bermuda: 'Bermuda', tenis: 'Tênis', sapato: 'Sapato', bone: 'Boné', relogio: 'Relógio', cinto: 'Cinto', oculos: 'Óculos', perfume: 'Perfume' };
const CAT_DO_TIPO = t => ['tenis', 'sapato'].includes(t) ? 'calcados' : ['bone', 'relogio', 'cinto', 'oculos'].includes(t) ? 'acessorios' : t === 'perfume' ? 'perfumes' : 'roupas';
// Posição automática: o tipo diz o compartimento (o usuário pode trocar).
const COMP_DO_TIPO = { camisa: 'cab1', polo: 'cab1', camiseta: 'prat', moletom: 'prat', calca: 'cab2', jaqueta: 'cab2', tenis: 'sapat', sapato: 'sapat', relogio: 'gav1', cinto: 'gav1', oculos: 'gav1', bermuda: 'gav2', perfume: 'perf', bone: 'perf' };

let n = 0;
const P = (tipo, nome, cor, corNome, o = {}) => ({ id: ++n, tipo, nome, cor, corNome, cat: CAT_DO_TIPO(tipo), comp: o.comp || COMP_DO_TIPO[tipo], est: o.est || ['Calor', 'Meia-estação'], oc: o.oc || ['Casual'], usos: o.usos ?? 0, ultimo: o.ult || null, compra: o.compra || dt(2, 1, 2025), tam: o.tam, mat: o.mat, fav: o.fav });
const PECAS = [
  P('camisa', 'Camisa linho branca', '#f3f1ea', 'branco', { oc: ['Trabalho', 'Sair'], usos: 14, ult: dt(11, 1), mat: 'linho', tam: 'M' }),
  P('camisa', 'Camisa xadrez azul', '#5b7fb8', 'azul', { oc: ['Casual', 'Sair'], usos: 9, ult: dt(10, 21) }),
  P('camisa', 'Camisa preta', '#1d1d1f', 'preto', { oc: ['Sair', 'Evento'], usos: 6, ult: dt(10, 28), est: ESTACOES }),
  P('camisa', 'Camisa oxford rosa', '#e9b8bd', 'rosa', { oc: ['Trabalho', 'Evento'], usos: 0, compra: dt(4, 10), tam: 'M' }),
  P('polo', 'Polo verde-musgo', '#5d6b45', 'verde', { oc: ['Trabalho', 'Casual'], usos: 11, ult: dt(11, 4) }),
  P('polo', 'Polo marinho', '#24324f', 'azul-marinho', { oc: ['Trabalho'], usos: 17, ult: dt(11, 7), fav: true }),
  P('camiseta', 'Camiseta branca', '#fafafa', 'branco', { usos: 31, ult: dt(11, 8), fav: true }),
  P('camiseta', 'Camiseta preta', '#222', 'preto', { usos: 26, ult: dt(11, 5) }),
  P('camiseta', 'Camiseta cinza mescla', '#a3a3a6', 'cinza', { usos: 12, ult: dt(10, 30) }),
  P('camiseta', 'Camiseta terracota', '#c0623e', 'terracota', { usos: 3, ult: dt(7, 20) }),
  P('camiseta', 'Camiseta da banda', '#3b3f8f', 'azul', { usos: 1, ult: dt(1, 14), compra: dt(0, 5, 2025) }),
  P('camiseta', 'Camiseta amarela', '#f2c94c', 'amarelo', { usos: 0, compra: dt(1, 2, 2025) }),
  P('moletom', 'Moletom cinza', '#8d8f94', 'cinza', { est: ['Frio', 'Meia-estação'], usos: 8, ult: dt(10, 12) }),
  P('moletom', 'Moletom vinho', '#6e2430', 'vinho', { est: ['Frio'], usos: 2, ult: dt(5, 3) }),
  P('jaqueta', 'Jaqueta jeans', '#4a6d99', 'jeans', { est: ['Meia-estação', 'Frio'], oc: ['Casual', 'Sair'], usos: 7, ult: dt(10, 26) }),
  P('jaqueta', 'Corta-vento preto', '#2b2d31', 'preto', { est: ESTACOES, oc: ['Casual', 'Trabalho'], usos: 5, ult: dt(10, 18), mat: 'impermeável' }),
  P('calca', 'Calça jeans escura', '#2f4466', 'jeans', { est: ESTACOES, oc: ['Casual', 'Sair', 'Trabalho'], usos: 28, ult: dt(11, 7), fav: true }),
  P('calca', 'Calça chino bege', '#cdb48c', 'bege', { oc: ['Trabalho', 'Sair'], usos: 15, ult: dt(11, 3) }),
  P('calca', 'Calça cinza alfaiataria', '#6f7176', 'cinza', { oc: ['Trabalho', 'Evento'], est: ESTACOES, usos: 4, ult: dt(9, 29) }),
  P('calca', 'Calça cargo verde', '#56603f', 'verde', { usos: 0, compra: dt(7, 2) }),
  P('bermuda', 'Bermuda jeans', '#6f8fb8', 'jeans', { est: ['Calor'], usos: 9, ult: dt(11, 6) }),
  P('bermuda', 'Bermuda bege', '#d8c39d', 'bege', { est: ['Calor'], usos: 6, ult: dt(10, 29) }),
  P('bermuda', 'Bermuda de treino', '#1f1f22', 'preto', { est: ['Calor'], oc: ['Treino'], comp: 'gav3', usos: 22, ult: dt(11, 8) }),
  P('camiseta', 'Dry-fit azul', '#2f7fd8', 'azul', { oc: ['Treino'], comp: 'gav3', usos: 20, ult: dt(11, 8) }),
  P('tenis', 'Tênis branco', '#f5f5f5', 'branco', { est: ESTACOES, oc: ['Casual', 'Sair', 'Trabalho'], usos: 40, ult: dt(11, 8), fav: true }),
  P('tenis', 'Tênis de corrida', '#ff6d4d', 'laranja', { est: ESTACOES, oc: ['Treino'], usos: 21, ult: dt(11, 8) }),
  P('sapato', 'Sapato marrom', '#5a3a26', 'marrom', { est: ESTACOES, oc: ['Trabalho', 'Evento'], usos: 3, ult: dt(8, 12) }),
  P('tenis', 'Tênis preto', '#202022', 'preto', { est: ESTACOES, usos: 10, ult: dt(10, 31) }),
  P('relogio', 'Relógio prata', '#b9bcc2', 'prata', { est: ESTACOES, oc: ['Trabalho', 'Sair', 'Evento'], usos: 19, ult: dt(11, 7) }),
  P('cinto', 'Cinto marrom', '#6b4429', 'marrom', { est: ESTACOES, oc: ['Trabalho', 'Evento'], usos: 12, ult: dt(11, 3) }),
  P('oculos', 'Óculos de sol', '#1d1d1f', 'preto', { est: ['Calor'], usos: 6, ult: dt(10, 30) }),
  P('bone', 'Boné preto', '#26262a', 'preto', { est: ['Calor'], usos: 5, ult: dt(10, 15) }),
  P('perfume', 'Perfume do dia', '#7fb3d5', 'azul', { est: ESTACOES, oc: ['Casual', 'Trabalho'], usos: 30, ult: dt(11, 8) }),
  P('perfume', 'Perfume de noite', '#7a4b2a', 'âmbar', { est: ['Frio', 'Meia-estação'], oc: ['Sair', 'Evento'], usos: 4, ult: dt(10, 21) }),
];
const pecaDe = id => PECAS.find(p => p.id === +id);
const noComp = id => PECAS.filter(p => p.comp === id);

// Looks: peças na colagem com posição (x, y em % do quadro), tamanho e giro.
const L = (id, nome, oc, itens, fav) => ({ id, nome, oc, fav, itens: itens.map(([p, x, y, s = 34, r = 0]) => ({ p, x, y, s, r })) });
const LOOKS = [
  L(1, 'Plantão tranquilo', 'Trabalho', [[6, 8, 4, 42], [17, 52, 10, 40], [25, 12, 62, 32, -6], [29, 66, 62, 22, 8]], true),
  L(2, 'Jantar leve', 'Sair', [[1, 6, 4, 42], [18, 52, 8, 40], [28, 14, 64, 32, -4], [34, 70, 60, 22]]),
  L(3, 'Sábado de feira', 'Casual', [[7, 8, 6, 40], [21, 54, 14, 36], [25, 18, 64, 32, 4], [31, 66, 64, 24, -8]], true),
  L(4, 'Chuva', 'Casual', [[16, 6, 2, 46], [9, 46, 22, 30, 6], [17, 56, 8, 38], [28, 14, 66, 30]]),
  L(5, 'Treino', 'Treino', [[24, 10, 6, 40], [23, 52, 14, 36], [26, 26, 64, 34, -4]]),
];
const lookDe = id => LOOKS.find(l => l.id === +id);

// Look usado por dia: guardado aqui; o Diário (fase 5) só lê.
const USOS = {
  1: { look: 3, lugar: 'Feira da Vila Prudente', oc: 'Casual' }, 2: { look: 1, lugar: 'Clínicas', oc: 'Trabalho' }, 3: { look: 1, lugar: 'Clínicas', oc: 'Trabalho' },
  4: { look: 4, lugar: 'Clínicas', oc: 'Trabalho' }, 5: { look: 2, lugar: 'Bar Esquina, Pinheiros', oc: 'Sair' }, 6: { look: 3, lugar: 'Casa', oc: 'Casual' },
  7: { look: 1, lugar: 'Clínicas', oc: 'Trabalho' }, 8: { look: 5, lugar: 'Academia do bairro', oc: 'Treino' },
  24: { look: 2, lugar: 'Ceia na casa da mãe', oc: 'Evento', plano: true },
};
// Novembro: só a contagem para o calendário não ficar vazio ao voltar o mês.

// ---------- Clima (Open-Meteo, São Paulo) e agenda do dia ----------
const CLIMA = { min: 17, max: 25, chuva: 80, chuvaHora: '16h', icone: 'cloud-rain', texto: 'Nublado, chuva à tarde' };
const AGENDA_HOJE = [{ h: '07:00', t: 'Plantão', l: 'Clínicas', oc: 'Trabalho' }, { h: '20:00', t: 'Jantar com a Marina', l: 'Pinheiros', oc: 'Sair' }];

// Sugestão: um item por vaga. Nota = dias parada (peça pouco usada sobe) + ocasião + estação. Travar mantém; "outra" pula a melhor.
const VAGAS = [['cima', ['camisa', 'polo', 'camiseta']], ['baixo', ['calca', 'bermuda']], ['pes', ['tenis', 'sapato']], ['camada', ['jaqueta', 'moletom']], ['extra', ['relogio', 'perfume']]];
const S = { oc: 'Trabalho', travadas: new Set(), pulos: {} };
function sugerir() {
  const est = CLIMA.max >= 28 ? 'Calor' : CLIMA.min < 15 ? 'Frio' : 'Meia-estação';
  const precisaCamada = CLIMA.chuva >= 50 || CLIMA.min < 18;
  return VAGAS.filter(([v]) => v !== 'camada' || precisaCamada).map(([vaga, tipos]) => {
    const cands = PECAS.filter(p => tipos.includes(p.tipo) && p.oc.includes(S.oc) && p.est.includes(est) && !(vaga === 'baixo' && p.tipo === 'bermuda' && CLIMA.max < 28))
      .map(p => ({ p, nota: Math.min(dias(p.ultimo) ?? 60, 60) + (p.fav ? 5 : 0) + (vaga === 'camada' && CLIMA.chuva >= 50 && p.mat === 'impermeável' ? 40 : 0) }))
      .sort((a, b) => b.nota - a.nota);
    const k = (S.pulos[vaga] || 0) % Math.max(1, cands.length);
    return { vaga, p: cands[k]?.p, total: cands.length };
  }).filter(x => x.p);
}
function porques(sug) {
  const r = [`<b>${CLIMA.min}°–${CLIMA.max}°</b>, ${CLIMA.texto.toLowerCase()} (${CLIMA.chuva}% às ${CLIMA.chuvaHora})`];
  const ag = AGENDA_HOJE.filter(a => a.oc === S.oc)[0]; if (ag) r.push(`<b>${ag.t}</b> às ${ag.h} na agenda → ${S.oc.toLowerCase()}`);
  const camada = sug.find(s => s.vaga === 'camada'); if (camada) r.push(`Chuva: <b>${camada.p.nome.toLowerCase()}</b>`);
  const parada = sug.map(s => s.p).filter(p => p.cat === 'roupas').sort((a, b) => (dias(b.ultimo) ?? 999) - (dias(a.ultimo) ?? 999))[0];
  if (parada && (dias(parada.ultimo) ?? 99) > 20) r.push(`<b>${parada.nome}</b> parada ${parada.ultimo ? 'há ' + dias(parada.ultimo) + ' dias' : 'desde a compra'}`);
  return r;
}

// Números
const vezesNoMes = () => Object.values(USOS).filter(u => !u.plano).length;
const ROUPAS = () => PECAS.filter(p => p.cat !== 'perfumes');
const paradas = () => ROUPAS().filter(p => (dias(p.ultimo) ?? dias(p.compra)) >= 90).sort((a, b) => (dias(b.ultimo) ?? dias(b.compra)) - (dias(a.ultimo) ?? dias(a.compra)));
// Doar/vender: nunca usada há 90+ dias da compra, ou parada há 180+ dias.
const DESTINO = {};
const doarVender = () => ROUPAS().filter(p => p.ultimo ? dias(p.ultimo) >= 180 : dias(p.compra) >= 90);

// ---------- Estado e casco ----------
const E = { aba: new URLSearchParams(location.search).get('aba') || 'armario', comp: null, cat: 'todas', mes: 11, look: null, quadro: null };
const ABAS = [['armario', 'Armário'], ['hoje', 'Hoje'], ['looks', 'Looks'], ['calendario', 'Calendário'], ['numeros', 'Números']];
const emIphone = () => matchMedia('(max-width: 700px)').matches;
const dlg = () => document.querySelector('dialog.criar');
function cabecalho() {
  return `<header class="cab-fin">
    <h1 class="titulo pagina-titulo">Armário<span>.</span></h1>
    <nav class="abas">${ABAS.map(([id, nome]) => `<button aria-pressed="${E.aba === id}" data-aba="${id}">${nome}${id === 'numeros' ? `<span class="badge">${doarVender().length}</span>` : ''}</button>`).join('')}</nav>
    <div class="cab-acoes">${E.aba === 'looks' ? `<button class="btn-hoje" data-montar="novo">Montar look</button>` : `<button class="btn-hoje" data-adicionar>Adicionar peças</button>`}</div>
  </header>`;
}
function render() {
  const tela = document.getElementById('tela');
  tela.innerHTML = cabecalho() + `<div class="corpo" data-aba="${E.aba}">${E.aba === 'looks' && E.quadro ? D.montar() : (D[E.aba] || (() => ''))()}</div>`;
  lucide.createIcons();
  D.depois?.();
}

// ---------- Telas comuns (as direções podem sobrescrever) ----------
const D = {};
const cartaoPeca = p => `<button class="cartao-pc" data-peca="${p.id}">${peca(p)}<b>${p.nome}</b><small>${p.usos ? p.usos + '× · ' + haQuanto(p.ultimo) : 'nunca usada'}</small></button>`;
const filtrosCat = () => `<div class="filtros">${[['todas', 'Tudo'], ...Object.entries(CATS)].map(([k, v]) => `<button class="filtro" aria-pressed="${E.cat === k}" data-cat="${k}">${v}</button>`).join('')}</div>`;
const doFiltro = l => l.filter(p => E.cat === 'todas' || p.cat === E.cat);

// Painel do compartimento (lado do armário)
function painelComp() {
  const c = compDe(E.comp);
  if (!c) return `<div class="bloco"><div class="rot"><span>Seu armário</span><span>${PECAS.length} peças</span></div>
    <p class="suave">Toque numa porta ou gaveta para abrir. Cada parte tem o nome do que você guarda nela.</p>
    <div class="resumo-comp">${COMP.map(c => `<button data-comp="${c.id}"><i data-lucide="${c.icone}"></i><span>${c.curto}<small>${c.dica}</small></span><b>${noComp(c.id).length || ''}</b></button>`).join('')}</div></div>`;
  const l = noComp(c.id);
  return `<div class="bloco"><div class="rot"><span>${c.nome}</span><button class="btn-ic mini" data-comp="${c.id}" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <p class="suave" style="margin:-6px 0 12px">${c.dica}</p>
    ${l.length ? `<div class="grade-pc">${l.map(cartaoPeca).join('')}</div>` : `<div class="livre">Nada catalogado aqui${c.id === 'gav4' ? ': meias, cuecas e pijamas ficam fora do Nucleus' : ''}.</div>`}</div>`;
}

D.hoje = () => {
  const sug = sugerir(), pqs = porques(sug);
  return `<div class="hoje">
    <section class="bloco sug">
      <div class="rot"><span>Sugestão de hoje · quarta, 9 de dezembro</span><span><i data-lucide="${CLIMA.icone}"></i> ${CLIMA.min}°–${CLIMA.max}°</span></div>
      <div class="ocs">${OCASIOES.map(o => `<button class="filtro" aria-pressed="${S.oc === o}" data-oc="${o}">${o}</button>`).join('')}</div>
      <div class="sug-pecas">${sug.map(s => `<div class="sug-p${S.travadas.has(s.vaga) ? ' travada' : ''}">
        <button class="sug-img" data-peca="${s.p.id}">${peca(s.p)}</button><b>${s.p.nome}</b><small>${haQuanto(s.p.ultimo)}</small>
        <span class="sug-acoes"><button data-travar="${s.vaga}" aria-label="${S.travadas.has(s.vaga) ? 'Destravar' : 'Travar'}" title="${S.travadas.has(s.vaga) ? 'Destravar' : 'Travar esta peça'}"><i data-lucide="${S.travadas.has(s.vaga) ? 'lock' : 'lock-open'}"></i></button>
        <button data-trocar="${s.vaga}" aria-label="Trocar só esta" title="Trocar só esta"${S.travadas.has(s.vaga) || s.total < 2 ? ' disabled' : ''}><i data-lucide="refresh-cw"></i></button></span></div>`).join('')}</div>
      <ul class="pq">${pqs.map(t => `<li>${t}</li>`).join('')}</ul>
      <div class="dlg-rodape" style="justify-content:flex-start"><button class="botao" data-usei="sug"><i data-lucide="check"></i>Vou com esse</button><button class="botao secundario" data-outra><i data-lucide="shuffle"></i>Pedir outra</button><button class="botao secundario" data-montar="sug"><i data-lucide="pencil"></i>Ajustar na colagem</button></div>
    </section>
    <aside class="hoje-lado">
      <div class="rot"><span>No Início</span></div>
      <div class="ini-card"><span class="ini-traco"></span><div class="ini-topo"><b>Look e clima</b><span><i data-lucide="${CLIMA.icone}"></i>${CLIMA.min}°–${CLIMA.max}° · chuva ${CLIMA.chuvaHora}</span></div>
        <div class="ini-pecas">${sug.slice(0, 4).map(s => peca(s.p)).join('')}</div><small class="suave">${S.oc} · jantar às 20h</small></div>
      <div class="rot" style="margin-top:20px"><span>Aviso das 7h</span></div>
      <div class="notif"><span class="n-ic">N</span><div><b>Hoje: ${CLIMA.min}°–${CLIMA.max}°, chuva às ${CLIMA.chuvaHora}</b><small>${sug.slice(0, 3).map(s => s.p.nome).join(' + ')}. Leve o corta-vento.</small></div></div>
      <p class="suave" style="font-size:13px;margin-top:10px">Clima de São Paulo (Open-Meteo). A ocasião vem da agenda; troque acima.</p>
    </aside></div>`;
};

const miniColagem = (l, cls = '') => `<div class="colagem ${cls}">${l.itens.map(i => `<span style="left:${i.x}%;top:${i.y}%;width:${i.s}%;--r:${i.r}deg">${peca(pecaDe(i.p))}</span>`).join('')}</div>`;
D.looks = () => `${'' /* filtros */}<div class="filtros"><button class="filtro" aria-pressed="true">Todos</button><button class="filtro"><i data-lucide="star" style="width:14px;height:14px"></i> Favoritos</button>${OCASIOES.map(o => `<button class="filtro">${o}</button>`).join('')}</div>
  <div class="grade-looks"><button class="look novo" data-montar="novo"><i data-lucide="plus"></i>Montar look</button>${LOOKS.map(l => `<button class="look" data-look="${l.id}">${miniColagem(l)}<span class="look-rod"><b>${l.nome}</b><small>${l.oc} · usado ${Object.values(USOS).filter(u => u.look === l.id && !u.plano).length}× em dezembro</small>${l.fav ? '<i data-lucide="star" class="fav"></i>' : ''}</span></button>`).join('')}</div>`;

// Montar look: quadro com peças arrastáveis; faixa de peças embaixo/ao lado.
D.montar = () => {
  const q = E.quadro;
  return `<button class="voltar" data-voltar><i data-lucide="arrow-left"></i>Looks</button>
  <div class="montar"><div><div class="quadro-look">${q.itens.map((i, k) => `<span class="item-q" data-k="${k}" style="left:${i.x}%;top:${i.y}%;width:${i.s}%;--r:${i.r}deg">${peca(pecaDe(i.p))}<button data-tirar="${k}" aria-label="Tirar"><i data-lucide="x"></i></button></span>`).join('') || '<p class="vazio-q">Toque nas peças para pôr na colagem. Arraste para arrumar.</p>'}</div>
    <p class="suave" style="font-size:13px;margin-top:8px">Arraste para mover · as peças já vêm sem fundo</p></div>
    <aside class="bloco montar-lado"><label class="ed-campo">Nome<input value="${q.nome}"></label>
      <div class="rot" style="margin-top:14px"><span>Ocasião</span></div><div class="ocs">${OCASIOES.map(o => `<button class="filtro" aria-pressed="${q.oc === o}" data-qoc="${o}">${o}</button>`).join('')}</div>
      <div class="rot" style="margin-top:14px"><span>Peças</span><span>${q.itens.length} na colagem</span></div>${filtrosCat()}
      <div class="faixa-pc">${doFiltro(PECAS).map(p => `<button data-por="${p.id}" class="${q.itens.some(i => i.p === p.id) ? 'usada' : ''}" title="${p.nome}">${peca(p)}</button>`).join('')}</div>
      <div class="dlg-rodape"><button class="botao secundario" data-qfav><i data-lucide="star"></i>${q.fav ? 'Favorito' : 'Favoritar'}</button><button class="botao secundario" data-usei="quadro">Usei hoje</button><button class="botao" data-salvo="Look salvo">Salvar</button></div></aside></div>`;
};

D.calendario = () => {
  const m = E.mes, ini = new Date(2026, m, 1), nd = new Date(2026, m + 1, 0).getDate(), off = ini.getDay();
  const cel = Array.from({ length: off }, () => '<span></span>').concat(Array.from({ length: nd }, (_, k) => {
    const d = k + 1, u = m === 11 && USOS[d], l = u && lookDe(u.look), hoje = m === 11 && d === 9;
    return `<button class="dia-c${hoje ? ' hoje' : ''}${u?.plano ? ' plano' : ''}${u ? ' tem' : ''}" ${u ? `data-uso="${d}"` : hoje ? 'data-usei="hoje"' : 'data-aviso="Toque num dia que já passou para lembrar o que usou"'}><small>${d}</small>${l ? miniColagem(l, 'mini') : hoje ? '<i data-lucide="plus"></i>' : ''}${u ? `<em>${u.oc}</em>` : ''}</button>`;
  })).join('');
  return `<div class="cal-cab"><button class="btn-ic" data-mes="-1" aria-label="Mês anterior"><i data-lucide="chevron-left"></i></button><b>${['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'][m]} de 2026</b><button class="btn-ic" data-mes="1" aria-label="Próximo mês"><i data-lucide="chevron-right"></i></button>
    <span class="suave">${m === 11 ? `${vezesNoMes()} dias registrados · tracejado = planejado` : 'sem registros (o histórico começa em dezembro)'}</span></div>
    <div class="cal"><div class="cal-sem">${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map(s => `<span>${s}</span>`).join('')}</div><div class="cal-grade">${cel}</div></div>`;
};

D.numeros = () => {
  const r = ROUPAS(), usadas = r.filter(p => p.usos), max = Math.max(...r.map(p => p.usos));
  const top = [...r].sort((a, b) => b.usos - a.usos).slice(0, 6), pouco = [...r].sort((a, b) => a.usos - b.usos || (dias(b.ultimo) ?? 999) - (dias(a.ultimo) ?? 999)).slice(0, 6);
  const dv = doarVender();
  const porCat = Object.entries(CATS).map(([k, v]) => { const l = PECAS.filter(p => p.cat === k); return [v, l.length, l.filter(p => p.ultimo && dias(p.ultimo) <= 30).length]; });
  return `<div class="nums">
    <div class="placar-g"><div><b>${PECAS.length}</b><span>peças</span></div><div><b>${Math.round(r.filter(p => p.ultimo && dias(p.ultimo) <= 30).length / r.length * 100)}%</b><span>usadas nos últimos 30 dias</span></div><div><b>${r.length - usadas.length}</b><span>nunca usadas</span></div><div><b>${paradas().length}</b><span>paradas há 90+ dias</span></div></div>
    <section class="bloco"><div class="rot"><span>Mais usadas</span><span>vezes</span></div>${top.map(p => barra(p, max)).join('')}</section>
    <section class="bloco"><div class="rot"><span>Usa pouco</span><span>última vez</span></div>${pouco.map(p => barra(p, max, true)).join('')}</section>
    <section class="bloco"><div class="rot"><span>Por categoria</span><span>usadas em 30 dias</span></div>${porCat.map(([v, t, u]) => `<div class="cat-l"><span>${v}</span><span class="tubo"><i style="width:${t ? u / t * 100 : 0}%"></i></span><b>${u}/${t}</b></div>`).join('')}</section>
    <section class="bloco doar"><div class="rot"><span>Doar ou vender</span><span>${dv.length} peças</span></div>
      <p class="suave" style="margin:-4px 0 12px;font-size:13px">Nunca usada 90 dias depois da compra, ou parada há 6 meses.</p>
      ${dv.map(p => `<div class="dv"><button data-peca="${p.id}">${peca(p)}</button><span><b>${p.nome}</b><small>${p.ultimo ? 'última vez ' + dm(p.ultimo) + ' · ' + p.usos + '×' : 'nunca usada · comprada ' + MESES[p.compra.getMonth()] + '/' + String(p.compra.getFullYear()).slice(2)}</small></span>
        <span class="segmentos mini">${['Doar', 'Vender', 'Manter'].map(o => `<button aria-pressed="${DESTINO[p.id] === o}" data-destino="${p.id}:${o}">${o}</button>`).join('')}</span></div>`).join('')}
      <p class="suave" style="font-size:12px;margin-top:10px">"Manter" tira da lista por 6 meses. Doada ou vendida sai do armário (fica no histórico dos looks).</p></section></div>`;
};
const barra = (p, max, ult) => `<button class="barra-u" data-peca="${p.id}">${peca(p)}<span><b>${p.nome}</b><span class="tubo"><i style="width:${p.usos / max * 100}%"></i></span></span><em>${ult ? (p.ultimo ? haQuanto(p.ultimo) : 'nunca') : p.usos + '×'}</em></button>`;

// ---------- Diálogos ----------
function abrirPeca(id) {
  const p = pecaDe(id), c = compDe(p.comp), looks = LOOKS.filter(l => l.itens.some(i => i.p === p.id));
  const linha = (ic, r, v) => `<div class="campo${v ? '' : ' vazio'}"><i data-lucide="${ic}"></i><span class="rot">${r}</span><span class="val">${v || '—'}</span></div>`;
  dlg().innerHTML = `<div class="dlg-topo"><span class="titulo" style="font-size:34px">${p.nome}</span><button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <div class="peca-d"><div class="foto-d">${peca(p)}${p.fav ? '<i data-lucide="star" class="fav"></i>' : ''}</div><div>
      ${linha('tag', 'Tipo', TIPOS[p.tipo] + ' · ' + CATS[p.cat])}${linha('palette', 'Cor', `<i class="bolinha" style="background:${p.cor}"></i>${p.corNome}`)}
      ${linha('sun-snow', 'Estação', p.est.join(', '))}${linha('sparkles', 'Ocasião', p.oc.join(', '))}${linha('ruler', 'Tamanho', p.tam)}${linha('layers', 'Material', p.mat)}
      ${linha('calendar', 'Comprada', MESES[p.compra.getMonth()] + '/' + p.compra.getFullYear())}${linha('door-open', 'No armário', c.nome)}</div></div>
    <div class="placar-p"><div><b>${p.usos}</b><span>vezes</span></div><div><b>${p.ultimo ? dias(p.ultimo) : '—'}</b><span>dias desde a última</span></div><div><b>${looks.length}</b><span>looks</span></div></div>
    ${looks.length ? `<div class="looks-p">${looks.map(l => `<button data-look="${l.id}">${miniColagem(l, 'mini')}<small>${l.nome}</small></button>`).join('')}</div>` : ''}
    <div class="dlg-rodape"><button class="botao secundario" data-aviso="Doar ou vender: sai do armário"><i data-lucide="heart-handshake"></i>Doar/vender</button><button class="botao secundario" data-aviso="Edita os campos"><i data-lucide="pencil"></i>Editar</button><button class="botao" data-montar="peca:${p.id}">Montar look com ela</button></div>`;
  if (!dlg().open) dlg().showModal(); lucide.createIcons();
}

// Adicionar em lote: chegam do Atalho do iPhone (fundo já removido) → Gemini sugere → revisão → salvar.
const LOTE = [
  { tipo: 'camisa', cor: '#9fc3e6', corNome: 'azul-claro', nome: 'Camisa azul-claro', est: ['Calor', 'Meia-estação'], oc: ['Trabalho'], conf: 'alta' },
  { tipo: 'calca', cor: '#232325', corNome: 'preto', nome: 'Calça preta', est: ESTACOES, oc: ['Sair', 'Trabalho'], conf: 'alta' },
  { tipo: 'tenis', cor: '#d9cbb0', corNome: 'bege', nome: 'Tênis bege', est: ESTACOES, oc: ['Casual'], conf: 'alta' },
  { tipo: 'moletom', cor: '#2c4a3a', corNome: 'verde-escuro', nome: 'Moletom verde', est: ['Frio'], oc: ['Casual'], conf: 'média', duvida: 'Moletom ou jaqueta?' },
  { tipo: 'perfume', cor: '#e6c27a', corNome: 'dourado', nome: 'Perfume', est: ESTACOES, oc: ['Sair'], conf: 'baixa', duvida: 'Escreva o nome do perfume' },
];
function abrirAdicionar(passo = 'inicio') {
  const d = dlg();
  if (passo === 'inicio') d.innerHTML = `<div class="dlg-topo"><span class="titulo" style="font-size:34px">Adicionar peças</span><button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <div class="fontes">
      <button data-add="chegou"><i data-lucide="smartphone"></i><b>Do iPhone</b><small>Atalho "Peças no Nucleus": escolhe várias fotos, o iPhone tira o fundo e manda.</small></button>
      <button data-add="colar"><i data-lucide="clipboard"></i><b>Colar recorte</b><small>Nas Fotos, segure a roupa › Copiar. Cole aqui.</small></button>
      <button data-add="foto"><i data-lucide="image-plus"></i><b>Fotos com fundo</b><small>Escolhe arquivos; ficam com o fundo (dá para trocar depois).</small></button></div>
    <div class="aviso-b" style="margin-top:14px"><i data-lucide="inbox"></i><span><b>5 fotos chegaram do iPhone</b> há 2 minutos, já sem fundo.</span><button class="botao" style="margin-left:auto" data-add="chegou">Revisar</button></div>`;
  if (passo === 'lendo') { d.innerHTML = `<div class="lendo"><span class="spin"></span><b>Olhando 5 peças…</b><small class="suave">Gemini sugere tipo, cor, estação e ocasião. Nada é salvo antes da revisão.</small></div>`; setTimeout(() => abrirAdicionar('revisar'), 1100); }
  if (passo === 'revisar') d.innerHTML = `<div class="dlg-topo"><span class="titulo" style="font-size:34px">Revisar 5 peças</span><button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <div class="lote">${LOTE.map((x, k) => `<div class="lote-i${x.duvida ? ' duvida' : ''}"><div class="foto-l">${peca(x)}<button aria-label="Remover da leva" title="Não salvar esta"><i data-lucide="trash-2"></i></button></div>
      <div class="lote-campos"><input class="lote-nome" value="${x.nome}">
        <div class="chips-l"><span class="chip forte"><i data-lucide="tag"></i>${TIPOS[x.tipo]}</span><span class="chip"><i class="bolinha" style="background:${x.cor}"></i>${x.corNome}</span>${x.est.length === 3 ? '<span class="chip">o ano todo</span>' : x.est.map(e => `<span class="chip">${e}</span>`).join('')}${x.oc.map(o => `<span class="chip">${o}</span>`).join('')}</div>
        <div class="lote-pos"><i data-lucide="door-open"></i>${compDe(COMP_DO_TIPO[x.tipo]).nome}<span class="suave">· automático</span><button data-aviso="Escolhe outro compartimento">trocar</button></div>
        ${x.duvida ? `<div class="conf"><i data-lucide="circle-help"></i>${x.duvida}</div>` : ''}
        <details class="mais-campos"><summary>Tamanho, material, data da compra</summary><div class="rev-linha"><label class="ed-campo">Tamanho<input placeholder="M"></label><label class="ed-campo">Material<input placeholder="algodão"></label><label class="ed-campo">Compra<input type="month" value="2026-12"></label></div></details></div></div>`).join('')}</div>
    <div class="dlg-rodape"><span class="suave" style="margin-right:auto;font-size:13px">Foto e tipo são obrigatórios; o resto pode ficar vazio.</span><button class="botao secundario" data-acao="fechar">Depois</button><button class="botao" data-salvo="5 peças no armário">Salvar 5</button></div>`;
  if (passo === 'colar') d.innerHTML = `<div class="dlg-topo"><span class="titulo" style="font-size:34px">Colar recorte</span><button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <div class="colar-area"><i data-lucide="clipboard-paste"></i><b>Toque e segure aqui › Colar</b><small class="suave">No PC: Ctrl V. Pode colar várias, uma de cada vez.</small></div>
    <ol class="passos-ios"><li>Abra a foto da roupa no app Fotos.</li><li>Segure o dedo em cima da roupa até ela brilhar.</li><li>Toque em <b>Copiar</b>, volte aqui e cole.</li></ol>
    <div class="dlg-rodape"><button class="botao" data-add="lendo">Pronto, revisar</button></div>`;
  if (passo === 'foto') return abrirAdicionar('lendo');
  if (!d.open) d.showModal(); lucide.createIcons();
}

function abrirUsei(origem) {
  const l = origem === 'quadro' ? E.quadro : origem === 'sug' ? { nome: 'Sugestão de hoje', itens: sugerir().map((s, k) => ({ p: s.p.id, x: [8, 50, 14, 52, 70][k], y: [4, 10, 62, 40, 66][k], s: 36, r: 0 })) } : origem === 'hoje' ? null : lookDe(origem);
  dlg().innerHTML = `<div class="dlg-topo"><span class="titulo" style="font-size:34px">Usei</span><button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    ${l ? miniColagem(l, 'usei-c') : `<div class="rot"><span>Qual look?</span></div><div class="looks-p">${LOOKS.map(k => `<button data-usei="${k.id}">${miniColagem(k, 'mini')}<small>${k.nome}</small></button>`).join('')}</div>`}
    <div class="rev-linha" style="grid-template-columns:140px 1fr;margin-top:14px"><label class="ed-campo">Data<input type="date" value="2026-12-09"></label><label class="ed-campo">Lugar<input placeholder="Clínicas, Paulista…" value="${AGENDA_HOJE[0].l}"></label></div>
    <div class="rot" style="margin-top:14px"><span>Ocasião</span><span>veio da agenda</span></div><div class="ocs">${OCASIOES.map(o => `<button class="filtro" aria-pressed="${o === S.oc}">${o}</button>`).join('')}</div>
    <p class="suave" style="font-size:13px;margin-top:12px">Conta um uso de cada peça. Aparece no calendário e, quando o Diário chegar, no dia.</p>
    <div class="dlg-rodape"><button class="botao secundario" data-acao="fechar">Cancelar</button><button class="botao" data-salvo="Look de hoje registrado">Registrar</button></div>`;
  if (!dlg().open) dlg().showModal(); lucide.createIcons();
}
function abrirUso(d) {
  const u = USOS[d], l = lookDe(u.look);
  dlg().innerHTML = `<div class="dlg-topo"><span class="titulo" style="font-size:34px">${SEMANA_N[new Date(2026, 11, d).getDay()]}, ${d}/12</span><button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    ${miniColagem(l, 'usei-c')}<div class="campo"><i data-lucide="shirt"></i><span class="rot">Look</span><span class="val">${l.nome}</span></div>
    <div class="campo"><i data-lucide="map-pin"></i><span class="rot">Lugar</span><span class="val">${u.lugar}</span></div><div class="campo"><i data-lucide="sparkles"></i><span class="rot">Ocasião</span><span class="val">${u.oc}</span></div>
    <div class="dlg-rodape"><button class="botao secundario" data-aviso="Apaga o registro do dia">Apagar</button><button class="botao" data-acao="fechar">${u.plano ? 'Planejado' : 'Ok'}</button></div>`;
  dlg().showModal(); lucide.createIcons();
}
// "+": Peça entra como mais um tipo.
function abrirCriar() {
  dlg().innerHTML = `<div class="dlg-topo" style="--cor:var(--casa)"><div class="segmentos"><button>Tarefa</button><button>Gasto</button><button>Pendência</button><button aria-pressed="true">Peça</button></div><button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <div class="fontes"><button data-add="foto"><i data-lucide="camera"></i><b>Tirar foto</b><small>Uma peça agora.</small></button><button data-add="colar"><i data-lucide="clipboard"></i><b>Colar recorte</b><small>Copiado das Fotos.</small></button><button data-add="chegou"><i data-lucide="inbox"></i><b>5 esperando</b><small>Vindas do Atalho.</small></button></div>`;
  dlg().showModal(); lucide.createIcons();
}

// Arrastar na colagem
function ligarArraste() {
  const q = document.querySelector('.quadro-look'); if (!q) return;
  q.querySelectorAll('.item-q').forEach(el => el.addEventListener('pointerdown', ev => {
    if (ev.target.closest('button')) return;
    const k = +el.dataset.k, r = q.getBoundingClientRect(), i = E.quadro.itens[k], sx = ev.clientX, sy = ev.clientY, x0 = i.x, y0 = i.y;
    el.setPointerCapture(ev.pointerId); el.classList.add('pegando');
    const mover = e => { i.x = Math.max(-10, Math.min(90, x0 + (e.clientX - sx) / r.width * 100)); i.y = Math.max(-10, Math.min(85, y0 + (e.clientY - sy) / r.height * 100)); el.style.left = i.x + '%'; el.style.top = i.y + '%'; };
    el.addEventListener('pointermove', mover);
    el.addEventListener('pointerup', () => { el.removeEventListener('pointermove', mover); el.classList.remove('pegando'); }, { once: true });
  }));
}

// ---------- Casco ----------
document.addEventListener('DOMContentLoaded', () => {
  document.body.insertAdjacentHTML('afterbegin', `<div class="app">
    <aside class="lateral">
      <div class="topo-lateral"><span class="marca">Nucleus<b>N</b></span>
        <button class="btn-recolher" data-acao="recolher" aria-label="Recolher menu"><i data-lucide="panel-left-close"></i></button></div>
      <button class="campo-busca" data-acao="busca"><i data-lucide="search"></i><span>Buscar</span><kbd>Ctrl K</kbd></button>
      <nav data-nav></nav>
      <div class="perfil"><span class="avatar">B</span><span>Brenno</span></div>
    </aside>
    <main id="tela"></main>
    <nav class="barra-inferior" aria-label="Navegação">
      <a href="#" data-aviso="Início ganha o cartão Look e clima"><i data-lucide="house"></i>Início</a>
      <a href="#" data-aviso="A agenda do dia sugere a ocasião do look"><i data-lucide="calendar"></i>Agenda</a>
      <button class="mais" data-acao="criar" aria-label="Criar"><i data-lucide="plus"></i></button>
      <a href="#" data-aviso="Finanças já existe"><i data-lucide="wallet"></i><span>Finanças</span></a>
      <button data-acao="tudo"><i data-lucide="layout-grid"></i>Tudo</button>
    </nav>
  </div>
  <dialog class="busca"><input placeholder="Buscar no Nucleus" aria-label="Buscar"><ul></ul></dialog>
  <dialog class="criar"></dialog>`);

  setTimeout(() => {
    document.querySelectorAll('.lateral .item').forEach(a => {
      const nome = a.querySelector('.rotulo').textContent;
      a.classList.toggle('ativo', nome === 'Guarda-roupa');
      if (['Guarda-roupa', 'Início', 'Agenda', 'Tarefas', 'Finanças', 'Pendências', 'Cardápio e receitas'].includes(nome)) { a.removeAttribute('data-breve'); a.querySelector('.breve')?.remove(); }
      if (nome === 'Guarda-roupa') a.dataset.aba = 'armario'; else if (!a.hasAttribute('data-breve')) a.dataset.aviso = `${nome} já existe; este protótipo é só o Guarda-roupa`;
    });
    render();
  });

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-aba],[data-aviso],[data-acao="criar"],[data-comp],[data-peca],[data-cat],[data-oc],[data-travar],[data-trocar],[data-outra],[data-usei],[data-uso],[data-montar],[data-look],[data-voltar],[data-por],[data-tirar],[data-qoc],[data-qfav],[data-mes],[data-destino],[data-adicionar],[data-add],[data-salvo],[data-d]');
    if (!el) return;
    const ds = el.dataset;
    if (el.matches('[data-acao="criar"]')) { e.stopImmediatePropagation(); e.preventDefault(); return abrirCriar(); }
    e.preventDefault();
    if (ds.aba) { el.closest('dialog')?.close(); html.classList.remove('tudo-aberto'); E.aba = ds.aba; E.quadro = null; render(); scrollTo(0, 0); }
    if (ds.aviso) aviso(ds.aviso);
    if (ds.comp) { E.comp = E.comp === ds.comp ? null : ds.comp; render(); }
    if (ds.peca) abrirPeca(ds.peca);
    if (ds.cat) { E.cat = ds.cat; render(); }
    if (ds.oc) { S.oc = ds.oc; S.pulos = {}; render(); }
    if (ds.travar) { S.travadas.has(ds.travar) ? S.travadas.delete(ds.travar) : S.travadas.add(ds.travar); render(); }
    if (ds.trocar) { S.pulos[ds.trocar] = (S.pulos[ds.trocar] || 0) + 1; render(); }
    if (ds.outra != null) { VAGAS.forEach(([v]) => { if (!S.travadas.has(v)) S.pulos[v] = (S.pulos[v] || 0) + 1; }); render(); aviso(S.travadas.size ? `Outra, mantendo ${S.travadas.size} travada${S.travadas.size > 1 ? 's' : ''}` : 'Outra sugestão'); }
    if (ds.usei) abrirUsei(ds.usei);
    if (ds.uso) abrirUso(+ds.uso);
    if (ds.montar) { dlg().close(); const [k, v] = ds.montar.split(':');
      E.quadro = k === 'sug' ? { nome: 'Look de hoje', oc: S.oc, itens: sugerir().map((s, j) => ({ p: s.p.id, x: [8, 50, 14, 52, 70][j], y: [4, 10, 62, 40, 66][j], s: 36, r: 0 })) }
        : k === 'peca' ? { nome: 'Novo look', oc: 'Casual', itens: [{ p: +v, x: 30, y: 20, s: 40, r: 0 }] }
        : k === 'look' ? structuredClone(lookDe(v)) : { nome: 'Novo look', oc: 'Casual', itens: [] };
      E.aba = 'looks'; render(); scrollTo(0, 0); }
    if (ds.look) { dlg().close(); E.quadro = structuredClone(lookDe(ds.look)); E.aba = 'looks'; render(); }
    if (ds.voltar != null) { E.quadro = null; render(); }
    if (ds.por) { const q = E.quadro, j = q.itens.findIndex(i => i.p === +ds.por);
      if (j >= 0) q.itens.splice(j, 1); else q.itens.push({ p: +ds.por, x: 10 + (q.itens.length * 17) % 60, y: 8 + (q.itens.length * 23) % 60, s: 34, r: 0 }); render(); }
    if (ds.tirar) { E.quadro.itens.splice(+ds.tirar, 1); render(); }
    if (ds.qoc) { E.quadro.oc = ds.qoc; render(); }
    if (ds.qfav != null) { E.quadro.fav = !E.quadro.fav; render(); }
    if (ds.mes) { E.mes = Math.max(10, Math.min(11, E.mes + +ds.mes)); render(); }
    if (ds.destino) { const [id, o] = ds.destino.split(':'); DESTINO[id] = o; render(); aviso(o === 'Manter' ? 'Fica; volta à lista em 6 meses' : `Marcada para ${o.toLowerCase()}`); }
    if (ds.adicionar != null) abrirAdicionar();
    if (ds.add) abrirAdicionar(ds.add === 'chegou' ? 'lendo' : ds.add);
    if (ds.salvo) { dlg().close(); aviso(ds.salvo); }
    if (ds.d) D.clique?.(el);
  }, true);
  document.querySelector('dialog.criar').addEventListener('click', e => { if (e.target.tagName === 'DIALOG') e.target.close(); });
  matchMedia('(max-width: 700px)').addEventListener('change', render);
});
D.depois = () => { ligarArraste(); D.depoisDirecao?.(); };
