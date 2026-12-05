// Fase 3 · base comum dos 2 protótipos de Casa e Receitas. Carregar ANTES de ../comum.js.
// ponytail: protótipo descartável, dados fictícios. A regra real (frescor, porções, baixa do estoque, lote, validade) vai para lib/ com teste.

const HOJE = new Date(2026, 11, 9); // quarta, 9 de dezembro de 2026
const dt = (m, d) => new Date(2026, m, d);
const SEMANA_N = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dm = d => `${d.getDate()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
const diasAte = d => Math.round((d - HOJE) / 864e5);
const quando = n => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : n < 0 ? `há ${-n} dias` : `em ${n} dias`;

// ---------- Casa ----------
// Planta numa grade de 15 × 12 (cada casa da grade ≈ 50 cm). Retângulos; cômodo em L = dois retângulos com o mesmo nome.
let COMODOS = [
  { id: 'sala', nome: 'Sala', x: 0, y: 0, w: 7, h: 7, icone: 'sofa' },
  { id: 'cozinha', nome: 'Cozinha', x: 7, y: 0, w: 5, h: 4, icone: 'cooking-pot' },
  { id: 'area', nome: 'Área de serviço', x: 12, y: 0, w: 3, h: 4, icone: 'washing-machine' },
  { id: 'corredor', nome: 'Corredor', x: 7, y: 4, w: 8, h: 3, icone: 'footprints' },
  { id: 'quarto', nome: 'Quarto', x: 0, y: 7, w: 7, h: 5, icone: 'bed-double' },
  { id: 'banheiro', nome: 'Banheiro', x: 7, y: 7, w: 4, h: 5, icone: 'bath' },
  { id: 'varanda', nome: 'Varanda', x: 11, y: 7, w: 4, h: 5, icone: 'sun' },
];
const comodoDe = id => COMODOS.find(c => c.id === id);

// Rotinas: o prazo conta da última vez feita.
const ROTINAS = [
  { id: 1, nome: 'Lavar roupa normal', comodo: 'area', cada: 7, ultima: dt(10, 30), icone: 'shirt' },
  { id: 2, nome: 'Lavar roupa branca', comodo: 'area', cada: 7, ultima: dt(11, 5), icone: 'shirt' },
  { id: 3, nome: 'Limpar o banheiro', comodo: 'banheiro', cada: 14, ultima: dt(10, 26), icone: 'spray-can' },
  { id: 4, nome: 'Trocar a roupa de cama', comodo: 'quarto', cada: 14, ultima: dt(11, 3), icone: 'bed' },
  { id: 5, nome: 'Limpar a geladeira', comodo: 'cozinha', cada: 30, ultima: dt(10, 6), icone: 'refrigerator' },
  { id: 6, nome: 'Tirar o pó', comodo: 'sala', cada: 14, ultima: dt(10, 29), icone: 'feather' },
  { id: 7, nome: 'Aspirar e varrer', comodo: 'sala', cada: 7, ultima: dt(11, 2), icone: 'brush-cleaning' },
];
// Frescor: atrasada (passou do prazo), quase (faltam ≤ 20% do intervalo, mínimo 1 dia), em dia.
function frescor(r) {
  const passou = -diasAte(r.ultima), resta = r.cada - passou;
  const estado = resta < 0 ? 'atrasada' : resta <= Math.max(1, Math.round(r.cada * .2)) ? 'quase' : 'emdia';
  const texto = resta < 0 ? `atrasada ${-resta} ${-resta === 1 ? 'dia' : 'dias'}` : resta === 0 ? 'vence hoje' : resta === 1 ? 'vence amanhã' : `em ${resta} dias`;
  return { estado, resta, texto, cheio: Math.max(0, Math.min(1, resta / r.cada)) };
}
const PENDENCIAS = [
  { id: 1, nome: 'Torneira da pia pingando', comodo: 'cozinha', status: 'aguardando', quem: 'Seu Carlos (encanador)', obs: 'Vem quinta de manhã', prazo: dt(11, 10) },
  { id: 2, nome: 'Trocar a lâmpada do corredor', comodo: 'corredor', status: 'afazer' },
  { id: 3, nome: 'Porta do guarda-roupa raspando', comodo: 'quarto', status: 'afazer', prazo: dt(11, 15) },
  { id: 4, nome: 'Instalar o varal de teto', comodo: 'varanda', status: 'feito', feito: dt(11, 2) },
];
const STATUS = { afazer: 'A fazer', aguardando: 'Aguardando', feito: 'Feito' };
function estadoComodo(id) {
  const fr = ROTINAS.filter(r => r.comodo === id).map(frescor);
  const pend = PENDENCIAS.filter(p => p.comodo === id && p.status !== 'feito');
  const atras = fr.filter(f => f.estado === 'atrasada').length;
  return { n: atras + pend.length, acende: atras + pend.length > 0, morno: fr.some(f => f.estado === 'quase'), pend, atras };
}

// ---------- Mercado e estoque ----------
const CORREDORES = ['Hortifrúti', 'Padaria', 'Açougue', 'Frios e laticínios', 'Mercearia', 'Bebidas', 'Congelados', 'Limpeza', 'Higiene'];
const LUGARES = { geladeira: 'Geladeira', congelador: 'Congelador', armario: 'Armário' };
let EST = [
  { id: 'leite', nome: 'Leite', q: 1, un: 'L', lugar: 'geladeira', val: dt(11, 13), est: 'acabando', corredor: 'Frios e laticínios', icone: 'milk' },
  { id: 'ovos', nome: 'Ovos', q: 6, un: 'un', lugar: 'geladeira', val: dt(11, 22), icone: 'egg' },
  { id: 'queijo', nome: 'Muçarela', q: 200, un: 'g', lugar: 'geladeira', val: dt(11, 11), icone: 'pizza' },
  { id: 'iogurte', nome: 'Iogurte natural', q: 2, un: 'un', lugar: 'geladeira', val: dt(11, 10), icone: 'cup-soda' },
  { id: 'tomate', nome: 'Tomate', q: 4, un: 'un', lugar: 'geladeira', val: dt(11, 14), icone: 'cherry' },
  { id: 'creme', nome: 'Creme de leite', q: 1, un: 'cx', lugar: 'geladeira', val: dt(11, 28), icone: 'package' },
  { id: 'cogumelo', nome: 'Cogumelo paris', q: 150, un: 'g', lugar: 'geladeira', val: dt(11, 11), icone: 'sprout' },
  { id: 'strog', nome: 'Strogonoff (lote)', q: 2, un: 'porções', lugar: 'geladeira', val: dt(11, 11), lote: true, icone: 'soup' },
  { id: 'frango', nome: 'Peito de frango', q: 600, un: 'g', lugar: 'congelador', val: dt(12, 20), icone: 'drumstick' },
  { id: 'feijaoc', nome: 'Feijão cozido (lote)', q: 4, un: 'porções', lugar: 'congelador', val: dt(12, 3), lote: true, icone: 'soup' },
  { id: 'arroz', nome: 'Arroz', q: 2, un: 'kg', lugar: 'armario', val: dt(17, 1), icone: 'wheat' },
  { id: 'arbo', nome: 'Arroz arbóreo', q: 500, un: 'g', lugar: 'armario', val: dt(15, 1), icone: 'wheat' },
  { id: 'macarrao', nome: 'Macarrão', q: 500, un: 'g', lugar: 'armario', val: dt(16, 1), icone: 'utensils' },
  { id: 'atum', nome: 'Atum', q: 3, un: 'lata', lugar: 'armario', val: dt(18, 1), icone: 'fish' },
  { id: 'molho', nome: 'Molho de tomate', q: 2, un: 'un', lugar: 'armario', val: dt(14, 1), icone: 'package' },
  { id: 'cafe', nome: 'Café', q: 100, un: 'g', lugar: 'armario', val: dt(13, 1), est: 'acabando', icone: 'coffee' },
  { id: 'azeite', nome: 'Azeite', q: 0, un: 'ml', lugar: 'armario', val: null, est: 'acabou', corredor: 'Mercearia', icone: 'droplet' },
  { id: 'cebola', nome: 'Cebola', q: 3, un: 'un', lugar: 'armario', val: dt(11, 20), icone: 'circle' },
  { id: 'alho', nome: 'Alho', q: 1, un: 'cabeça', lugar: 'armario', val: dt(11, 30), icone: 'circle-dot' },
  { id: 'farinha', nome: 'Farinha de trigo', q: 1, un: 'kg', lugar: 'armario', val: dt(14, 1), icone: 'wheat' },
];
const estDe = id => EST.find(e => e.id === id);
const vence = e => e.val ? diasAte(e.val) : 999;
const vencendo = () => EST.filter(e => e.q > 0 && vence(e) <= 2).sort((a, b) => vence(a) - vence(b));
let LISTA = [
  { id: 1, nome: 'Leite', q: '2 L', corredor: 'Frios e laticínios', de: 'acabando no estoque', est: 'leite' },
  { id: 2, nome: 'Azeite', q: '1 un', corredor: 'Mercearia', de: 'acabou no estoque', est: 'azeite' },
  { id: 3, nome: 'Café', q: '500 g', corredor: 'Mercearia', de: 'acabando no estoque', est: 'cafe' },
  { id: 4, nome: 'Banana', q: '6 un', corredor: 'Hortifrúti', feito: true },
  { id: 5, nome: 'Cebolinha', q: '1 maço', corredor: 'Hortifrúti', de: 'Frango xadrez, sexta' },
  { id: 6, nome: 'Pimentão', q: '2 un', corredor: 'Hortifrúti', de: 'Frango xadrez, sexta' },
  { id: 7, nome: 'Pão de forma', q: '1 un', corredor: 'Padaria' },
  { id: 8, nome: 'Carne moída', q: '500 g', corredor: 'Açougue' },
  { id: 9, nome: 'Detergente', q: '2 un', corredor: 'Limpeza', feito: true },
  { id: 10, nome: 'Saco de lixo', q: '1 pct', corredor: 'Limpeza' },
  { id: 11, nome: 'Pasta de dente', q: '1 un', corredor: 'Higiene' },
];
const OFF = { ligado: false, fila: 0 };

// ---------- Receitas ----------
const i = (nome, q, un, est) => ({ nome, q, un, est });
const RECEITAS = [
  { id: 'strog', nome: 'Strogonoff de frango', tempo: 35, porcoes: 4, dif: 'Fácil', fav: true, colecao: 'Marmita', cor: '#c9773a', origem: 'site', link: 'panelinha.com.br/receita/strogonoff',
    ing: [i('Peito de frango', 600, 'g', 'frango'), i('Cebola', 1, 'un', 'cebola'), i('Alho', 2, 'dentes', 'alho'), i('Creme de leite', 1, 'cx', 'creme'), i('Molho de tomate', 3, 'col. sopa', 'molho'), i('Cogumelo paris', 150, 'g', 'cogumelo'), i('Azeite', 2, 'col. sopa', 'azeite')],
    passos: [{ t: 'Corte o frango em tiras e tempere com sal e pimenta.' }, { t: 'Doure o frango no azeite em fogo alto, em duas levas.', timer: 6 },
      { t: 'Refogue a cebola e o alho na mesma panela até a cebola ficar transparente.', timer: 4 }, { t: 'Junte o cogumelo e o molho de tomate e cozinhe.', timer: 5 },
      { t: 'Volte o frango, desligue o fogo e misture o creme de leite.' }], obs: 'Rende bem para marmita: dura 3 dias na geladeira.', nota: 5 },
  { id: 'risoto', nome: 'Risoto de cogumelos', tempo: 40, porcoes: 2, dif: 'Média', fav: true, colecao: 'Jantar', cor: '#9a8a6a', origem: 'YouTube',
    ing: [i('Arroz arbóreo', 160, 'g', 'arbo'), i('Cogumelo paris', 150, 'g', 'cogumelo'), i('Cebola', 1, 'un', 'cebola'), i('Muçarela', 50, 'g', 'queijo'), i('Caldo de legumes', 800, 'ml')],
    passos: [{ t: 'Refogue a cebola.', timer: 3 }, { t: 'Toste o arroz e vá colocando o caldo aos poucos.', timer: 18 }, { t: 'Junte cogumelo e queijo no fim.' }] },
  { id: 'xadrez', nome: 'Frango xadrez', tempo: 30, porcoes: 4, dif: 'Fácil', colecao: 'Marmita', cor: '#b5542f', origem: 'YouTube',
    ing: [i('Peito de frango', 500, 'g', 'frango'), i('Pimentão', 2, 'un'), i('Cebola', 1, 'un', 'cebola'), i('Shoyu', 4, 'col. sopa'), i('Cebolinha', 1, 'maço')], passos: [{ t: 'Salteie tudo em fogo alto.', timer: 10 }] },
  { id: 'omelete', nome: 'Omelete de queijo', tempo: 10, porcoes: 1, dif: 'Fácil', colecao: 'Café', cor: '#e2b340', origem: 'manual',
    ing: [i('Ovos', 2, 'un', 'ovos'), i('Muçarela', 40, 'g', 'queijo'), i('Tomate', 1, 'un', 'tomate')], passos: [{ t: 'Bata os ovos e leve à frigideira.', timer: 3 }] },
  { id: 'sugo', nome: 'Macarrão com atum', tempo: 20, porcoes: 2, dif: 'Fácil', colecao: 'Jantar', cor: '#c4472f', origem: 'foto',
    ing: [i('Macarrão', 250, 'g', 'macarrao'), i('Atum', 1, 'lata', 'atum'), i('Molho de tomate', 1, 'un', 'molho'), i('Alho', 2, 'dentes', 'alho')], passos: [{ t: 'Cozinhe a massa.', timer: 9 }] },
  { id: 'feijao', nome: 'Feijão caseiro', tempo: 90, porcoes: 8, dif: 'Fácil', colecao: 'Marmita', cor: '#5a3b2a', origem: 'manual',
    ing: [i('Feijão carioca', 500, 'g'), i('Cebola', 1, 'un', 'cebola'), i('Alho', 3, 'dentes', 'alho')], passos: [{ t: 'Cozinhe na pressão.', timer: 30 }] },
  { id: 'panqueca', nome: 'Panqueca de banana', tempo: 15, porcoes: 1, dif: 'Fácil', colecao: 'Café', cor: '#d9a441', origem: 'Instagram',
    ing: [i('Banana', 1, 'un'), i('Ovos', 2, 'un', 'ovos'), i('Farinha de trigo', 2, 'col. sopa', 'farinha')], passos: [{ t: 'Amasse, misture e doure dos dois lados.', timer: 4 }] },
  { id: 'bolo', nome: 'Bolo de cenoura', tempo: 60, porcoes: 10, dif: 'Média', testar: true, colecao: 'Doces', cor: '#e07b2c', origem: 'Instagram',
    ing: [i('Cenoura', 3, 'un'), i('Ovos', 3, 'un', 'ovos'), i('Farinha de trigo', 2, 'xíc.', 'farinha'), i('Açúcar', 2, 'xíc.')], passos: [{ t: 'Bata, asse.', timer: 40 }] },
];
const recDe = id => RECEITAS.find(r => r.id === id);
const temNoEstoque = g => g.est && estDe(g.est)?.q > 0;
const qtdTxt = (g, f = 1) => { const q = g.q * f; return `${Number.isInteger(q) ? q : q.toFixed(1).replace('.', ',')} ${g.un}`; };
// "O que dá para fazer com o que tenho" (sem IA): % de ingredientes no estoque; desempata quem usa algo vencendo.
function daPraFazer() {
  const venc = vencendo().map(e => e.id);
  return RECEITAS.map(r => { const tem = r.ing.filter(temNoEstoque), usa = r.ing.filter(g => venc.includes(g.est)).map(g => estDe(g.est));
    return { r, tem: tem.length, falta: r.ing.filter(g => !temNoEstoque(g)), usa, nota: tem.length / r.ing.length + usa.length * .15 }; })
    .sort((a, b) => b.nota - a.nota);
}

// Semana: segunda 7 a domingo 13. Espaço: receita, sobra (marmita/lote), delivery, fora, livre. comeu = registrado.
const REFEICOES = [['cafe', 'Café', '8h'], ['almoco', 'Almoço', '12h'], ['jantar', 'Jantar', '19h30'], ['ceia', 'Ceia', '21h']];
const DIAS_SEM = [7, 8, 9, 10, 11, 12, 13].map(d => dt(11, d));
const r_ = id => ({ tipo: 'receita', rec: id }), sobra = (id, lote) => ({ tipo: 'sobra', rec: id, lote }), fora = t => ({ tipo: 'fora', texto: t }), dlv = t => ({ tipo: 'delivery', texto: t });
const SEMANA = {
  7: { cafe: { ...r_('omelete'), comeu: true }, almoco: { ...r_('strog'), comeu: true, loteDe: 4 }, jantar: { ...fora('Bar Esquina'), comeu: true }, ceia: null },
  8: { cafe: { ...r_('panqueca'), comeu: true }, almoco: { ...sobra('strog', true), comeu: true }, jantar: { ...r_('sugo'), comeu: true }, ceia: null },
  9: { cafe: r_('omelete'), almoco: sobra('strog', true), jantar: r_('risoto'), ceia: null },
  10: { cafe: null, almoco: sobra('strog', true), jantar: dlv('iFood'), ceia: null, extras: [['Lanche da tarde', '16h', r_('panqueca')]] },
  11: { cafe: r_('omelete'), almoco: sobra('feijao', true), jantar: r_('xadrez'), ceia: null },
  12: { cafe: null, almoco: fora('Almoço na mãe'), jantar: sobra('xadrez'), ceia: null },
  13: { cafe: r_('panqueca'), almoco: r_('feijao'), jantar: null, ceia: null },
};
const textoEspaco = s => !s ? '' : s.tipo === 'receita' ? recDe(s.rec).nome : s.tipo === 'sobra' ? `${recDe(s.rec).nome}` : s.texto;
const rotuloEspaco = s => !s ? '' : { receita: 'receita', sobra: s.lote ? 'lote' : 'sobra', fora: 'comer fora', delivery: 'delivery' }[s.tipo];
const iconeEspaco = s => !s ? 'plus' : { receita: 'chef-hat', sobra: 'box', fora: 'map-pin', delivery: 'bike' }[s.tipo];

// ---------- Estado e casco ----------
const E = { aba: new URLSearchParams(location.search).get('aba') || 'casa', comodo: null, editor: false, receita: null, pag: 0, porcoes: null, filtro: 'todas' };
const ABAS = [['casa', 'Casa', 'house'], ['mercado', 'Mercado', 'shopping-cart'], ['estoque', 'Estoque', 'refrigerator'], ['receitas', 'Receitas', 'book-open'], ['semana', 'Semana', 'calendar-days']];
function cabecalho() {
  const naLista = LISTA.filter(l => !l.feito).length;
  return `<header class="cab-fin">
    <h1 class="titulo pagina-titulo">${E.aba === 'receitas' || E.aba === 'semana' ? 'Cozinha' : 'Casa'}<span>.</span></h1>
    <nav class="abas">${ABAS.map(([id, nome]) => `<button aria-pressed="${E.aba === id}" data-aba="${id}">${nome}${id === 'mercado' ? `<span class="badge">${naLista}</span>` : ''}</button>`).join('')}</nav>
    <div class="cab-acoes">${E.aba === 'receitas' ? `<button class="btn-hoje" data-importar>Importar receita</button>` : E.aba === 'casa' ? `<button class="btn-ic" data-editor aria-label="Editar planta" title="Editar planta"><i data-lucide="pencil-ruler"></i></button><button class="btn-hoje" data-acao="criar">Nova pendência</button>` : `<button class="btn-hoje" data-acao="criar">Adicionar</button>`}</div>
  </header>`;
}
const emIphone = () => matchMedia('(max-width: 700px)').matches;
function render() {
  const tela = document.getElementById('tela');
  tela.innerHTML = (E.editor ? '' : cabecalho()) + `<div class="corpo" data-aba="${E.aba}">${E.editor ? editor() : E.aba === 'receitas' && E.receita ? D.receita() : (D[E.aba] || (() => ''))()}</div>`;
  lucide.createIcons();
  D.depois?.();
}

// ---------- Planta (comum; cada direção estiliza) ----------
function planta({ edit = false } = {}) {
  return `<div class="planta${edit ? ' edit' : ''}" style="--cols:15;--rows:12">${COMODOS.map(c => { const s = estadoComodo(c.id);
    return `<button class="comodo${s.acende ? ' acende' : ''}${s.morno && !s.acende ? ' morno' : ''}${E.comodo === c.id ? ' sel' : ''}" data-comodo="${c.id}"
      style="grid-column:${c.x + 1} / span ${c.w};grid-row:${c.y + 1} / span ${c.h}">
      <span class="c-nome">${c.nome}</span>${!edit && s.n ? `<span class="c-n">${s.n}</span>` : ''}${edit ? `<span class="c-med">${c.w * .5} × ${c.h * .5} m</span><span class="alca" data-alca="${c.id}"></span>` : ''}</button>`; }).join('')}</div>`;
}
function editor() {
  const c = comodoDe(E.comodo) || COMODOS[0];
  return `<div class="editor">
    <header class="ed-topo"><div><span class="titulo" style="font-size:44px;line-height:.9">Editar planta</span><p class="suave">Arraste para mover, puxe o canto para mudar o tamanho. Encaixa na grade de 50 cm.</p></div>
      <div class="cab-acoes"><button class="botao secundario" data-novo-comodo><i data-lucide="plus"></i>Cômodo</button><button class="botao" data-editor>Pronto</button></div></header>
    <div class="ed-corpo"><div class="ed-grade">${planta({ edit: true })}</div>
      <aside class="ed-lado bloco"><div class="rot"><span>Cômodo</span></div>
        <label class="ed-campo">Nome<input value="${c.nome}" data-nome="${c.id}"></label>
        <div class="ed-med"><span>Largura <b>${c.w * .5} m</b></span><span>Fundo <b>${c.h * .5} m</b></span></div>
        <div class="rot" style="margin-top:16px"><span>Ícone</span></div>
        <div class="ed-icones">${['sofa', 'cooking-pot', 'bed-double', 'bath', 'washing-machine', 'sun', 'footprints', 'monitor', 'door-open'].map(ic => `<button aria-pressed="${ic === c.icone}"><i data-lucide="${ic}"></i></button>`).join('')}</div>
        <button class="botao secundario" style="margin-top:16px" data-aviso="Cômodo em L: duplique e encoste; os dois ficam com o mesmo nome"><i data-lucide="copy"></i>Duplicar (para fazer L)</button>
        <button class="botao secundario" style="margin-top:8px" data-aviso="Apagar pergunta para onde vão as rotinas e pendências"><i data-lucide="trash-2"></i>Apagar</button>
      </aside></div></div>`;
}
// Arrastar e redimensionar na grade (pointer events).
document.addEventListener('pointerdown', e => {
  const alvo = e.target.closest('.planta.edit .comodo'); if (!alvo) return;
  const grade = alvo.parentElement.getBoundingClientRect(), cel = grade.width / 15, c = comodoDe(alvo.dataset.comodo);
  const alca = e.target.closest('[data-alca]'), x0 = e.clientX, y0 = e.clientY, ini = { ...c };
  E.comodo = c.id; e.preventDefault();
  const mover = ev => { const dx = Math.round((ev.clientX - x0) / cel), dy = Math.round((ev.clientY - y0) / cel);
    if (alca) { c.w = Math.max(2, Math.min(15 - c.x, ini.w + dx)); c.h = Math.max(2, Math.min(12 - c.y, ini.h + dy)); }
    else { c.x = Math.max(0, Math.min(15 - c.w, ini.x + dx)); c.y = Math.max(0, Math.min(12 - c.h, ini.y + dy)); }
    alvo.style.gridColumn = `${c.x + 1} / span ${c.w}`; alvo.style.gridRow = `${c.y + 1} / span ${c.h}`;
    alvo.querySelector('.c-med').textContent = `${c.w * .5} × ${c.h * .5} m`; };
  const soltar = () => { removeEventListener('pointermove', mover); render(); };
  addEventListener('pointermove', mover); addEventListener('pointerup', soltar, { once: true });
});

// ---------- Diálogos comuns ----------
const dlg = () => document.querySelector('dialog.criar');
function abrirRotina(id) {
  const r = ROTINAS.find(r => r.id === id), f = frescor(r);
  const hist = [0, 1, 2, 3, 4, 5].map(k => new Date(+r.ultima - k * (r.cada + (k % 2 ? 2 : -1)) * 864e5));
  dlg().innerHTML = `<div class="dlg-topo" style="--cor:var(--casa)"><span class="etq ${f.estado}">${f.texto}</span><button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <h2 class="titulo dlg-titulo">${r.nome}</h2>
    <div class="frescor grande-f ${f.estado}"><i style="width:${f.cheio * 100}%"></i></div>
    <div class="campos">
      <div class="campo"><i data-lucide="repeat"></i><span class="rot">De quanto em quanto</span><span class="val">a cada ${r.cada} dias, contando da última vez</span></div>
      <div class="campo"><i data-lucide="${comodoDe(r.comodo).icone}"></i><span class="rot">Cômodo</span><span class="val">${comodoDe(r.comodo).nome}</span></div>
      <div class="campo"><i data-lucide="history"></i><span class="rot">Última vez</span><span class="val">${SEMANA_N[r.ultima.getDay()]}, ${dm(r.ultima)} (${quando(diasAte(r.ultima))})</span></div>
      <div class="campo"><i data-lucide="bell"></i><span class="rot">Aviso</span><span class="val">no resumo das 9h, quando atrasar</span></div>
    </div>
    <div class="hist"><span class="suave">Histórico</span>${hist.map(d => `<span class="pt-h" title="${dm(d)}">${dm(d)}</span>`).join('')}</div>
    <div class="dlg-rodape"><button class="botao secundario" data-aviso="Escolhe o dia em que fez">Fiz em outro dia</button><button class="botao" data-feita="${r.id}"><i data-lucide="check"></i>Feita hoje</button></div>`;
  dlg().showModal(); lucide.createIcons();
}
function abrirPendencia(id) {
  const p = PENDENCIAS.find(p => p.id === id) || { id: 0, nome: '', comodo: E.comodo || 'cozinha', status: 'afazer' };
  dlg().innerHTML = `<div class="dlg-topo" style="--cor:var(--casa)"><div class="segmentos">${Object.entries(STATUS).map(([k, v]) => `<button aria-pressed="${p.status === k}" data-status="${p.id}:${k}">${v}</button>`).join('')}</div>
      <button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <input class="nl-grande" placeholder="O que precisa?" value="${p.nome}">
    <div class="campos">
      <div class="campo"><i data-lucide="${comodoDe(p.comodo).icone}"></i><span class="rot">Cômodo</span><span class="val">${comodoDe(p.comodo).nome}</span></div>
      <div class="campo${p.prazo ? '' : ' vazio'}"><i data-lucide="calendar"></i><span class="rot">Prazo</span><span class="val">${p.prazo ? `${dm(p.prazo)} · aparece na Agenda` : 'sem prazo'}</span></div>
      <div class="campo${p.quem ? '' : ' vazio'}"><i data-lucide="user-round"></i><span class="rot">Quem resolve</span><span class="val">${p.quem || 'texto livre (liga a Pessoas na fase 6)'}</span></div>
      <div class="campo${p.obs ? '' : ' vazio'}"><i data-lucide="text"></i><span class="rot">Observação</span><span class="val">${p.obs || '—'}</span></div>
    </div>
    <div class="dlg-rodape"><button class="botao secundario" data-acao="fechar">Cancelar</button><button class="botao" data-salvo="Pendência salva">Salvar</button></div>`;
  dlg().showModal(); lucide.createIcons();
}
function abrirCriar() {
  dlg().innerHTML = `<div class="dlg-topo" style="--cor:var(--casa)"><div class="segmentos"><button aria-pressed="true">Pendência</button><button data-criar-tipo="mercado">Mercado</button><button data-importar>Receita</button></div>
      <button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <input class="nl-grande" placeholder='"trocar a resistência do chuveiro, banheiro"'>
    <div class="nl-previa"><span class="chip" style="background:var(--casa)"><i data-lucide="wrench"></i>Pendência</span><span class="chip"><i data-lucide="bath"></i>Banheiro</span><span class="chip"><i data-lucide="circle-dashed"></i>A fazer</span></div>
    <div class="dlg-rodape"><button class="botao secundario" data-acao="fechar">Cancelar</button><button class="botao" data-salvo="Pendência criada no banheiro">Criar</button></div>
    <div class="outros-tipos">No "+" também: <a href="#" style="--cor:var(--hoje)"><i data-lucide="circle-check"></i>Tarefa</a><a href="#" style="--cor:var(--hoje)"><i data-lucide="calendar"></i>Evento</a><a href="#" style="--cor:var(--dinheiro)"><i data-lucide="wallet"></i>Gasto</a></div>`;
  dlg().showModal(); lucide.createIcons();
}
function abrirCriarMercado() {
  dlg().innerHTML = `<div class="dlg-topo" style="--cor:var(--casa)"><div class="segmentos"><button data-criar-tipo="pend">Pendência</button><button aria-pressed="true">Mercado</button><button data-importar>Receita</button></div>
      <button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <input class="nl-grande" placeholder='"2 leite, banana, sabão em pó"'>
    <div class="nl-previa"><span class="chip" style="background:var(--casa)"><i data-lucide="milk"></i>Leite · 2 · Frios e laticínios</span><span class="chip"><i data-lucide="banana"></i>Banana · Hortifrúti</span><span class="chip"><i data-lucide="spray-can"></i>Sabão em pó · Limpeza</span></div>
    <p class="suave" style="font-size:13px">Vírgula separa os itens. O corredor vem do nome; o que você corrigir, ele lembra.</p>
    <div class="dlg-rodape"><button class="botao secundario" data-acao="fechar">Cancelar</button><button class="botao" data-salvo="3 itens na lista">Pôr na lista</button></div>`;
  dlg().showModal(); lucide.createIcons();
}
function abrirGuardar() {
  const itens = LISTA.filter(l => l.feito);
  const lugar = n => /leite|iogurte|queijo|carne/i.test(n) ? 'geladeira' : 'armario';
  dlg().innerHTML = `<div class="dlg-topo"><span class="titulo" style="font-size:34px">Guardar as compras</span><button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <p class="suave">O que você marcou no mercado entra no estoque. Validade sugerida; confira na embalagem.</p>
    <div class="guardar">${itens.map(l => `<div class="g-item"><b>${l.nome}</b><span class="suave">${l.q}</span>
      <span class="segmentos mini">${Object.entries(LUGARES).map(([k, v]) => `<button aria-pressed="${k === lugar(l.nome)}">${v}</button>`).join('')}</span>
      ${/detergente|saco|pasta/i.test(l.nome) ? '<span class="suave">sem validade</span>' : `<label class="val-in">Vence<input type="date" value="2026-12-${l.nome === 'Banana' ? '14' : '20'}"></label>`}</div>`).join('')}</div>
    <div class="dlg-rodape"><button class="botao secundario" data-acao="fechar">Depois</button><button class="botao" data-guardou>Guardar ${itens.length} itens</button></div>`;
  dlg().showModal(); lucide.createIcons();
}
// Importar e revisar: link (site, YouTube, Instagram), foto, colar texto, manual.
function abrirImportar(passo = 'escolher', fonte = 'Instagram') {
  const d = dlg();
  if (passo === 'escolher') d.innerHTML = `<div class="dlg-topo" style="--cor:var(--casa)"><span class="titulo" style="font-size:34px">Importar receita</span><button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <input class="nl-grande" style="font-size:22px" placeholder="Cole o link (site, YouTube ou Instagram)" value="instagram.com/reel/C9x…">
    <div class="fontes">
      <button data-imp="site"><i data-lucide="globe"></i><b>Site</b><small>lê a página</small></button>
      <button data-imp="YouTube"><i data-lucide="youtube"></i><b>YouTube</b><small>o Gemini assiste (vídeo público)</small></button>
      <button data-imp="Instagram"><i data-lucide="instagram"></i><b>Instagram</b><small>legenda; se não vier, cole ou mande print</small></button>
      <button data-imp="foto"><i data-lucide="camera"></i><b>Foto</b><small>livro ou caderno</small></button>
      <button data-imp="manual"><i data-lucide="pencil"></i><b>Escrever</b><small>do zero</small></button></div>
    <p class="suave" style="font-size:13px;margin-top:12px"><i data-lucide="shield-check" style="width:14px;height:14px;vertical-align:-2px"></i> Só vai ao Gemini o link, a foto ou o texto da receita. Nada pessoal. Pelo iPhone: Compartilhar → Nucleus → Receita.</p>`;
  if (passo === 'planoB') d.innerHTML = `<div class="dlg-topo"><span class="titulo" style="font-size:34px">Instagram</span><button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <div class="aviso-b"><i data-lucide="info"></i><span>O Instagram não deixou ler este post pelo link. Dá para seguir de dois jeitos:</span></div>
    <textarea class="colar" placeholder="Cole aqui a legenda do post">BOLO DE CENOURA FOFINHO 🥕
3 cenouras médias, 3 ovos, 1 xíc. de óleo… bata no liquidificador…</textarea>
    <div class="dlg-rodape"><button class="botao secundario" data-imp="foto"><i data-lucide="image"></i>Mandar prints</button><button class="botao" data-imp-rev="Instagram">Ler a legenda</button></div>`;
  if (passo === 'lendo') { d.innerHTML = `<div class="lendo"><span class="spin"></span><b>Lendo ${fonte === 'YouTube' ? 'o vídeo' : fonte === 'foto' ? 'a foto' : 'a receita'}…</b><small class="suave">Gemini, grátis. Nada é salvo antes de você revisar.</small></div>`;
    setTimeout(() => abrirImportar('revisar', fonte), 1100); }
  if (passo === 'revisar') { const r = recDe('bolo');
    d.innerHTML = `<div class="dlg-topo"><span class="titulo" style="font-size:34px">Revisar antes de salvar</span><button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <div class="rev-receita">
      <label class="ed-campo">Nome<input value="${r.nome}"></label>
      <div class="rev-linha"><label class="ed-campo">Tempo<input value="${r.tempo} min"></label><label class="ed-campo">Rende<input value="${r.porcoes} fatias"></label><label class="ed-campo">Dificuldade<input value="${r.dif}"></label></div>
      <div class="rot" style="margin-top:6px"><span>Ingredientes</span><span>ligados ao estoque</span></div>
      ${r.ing.concat([i('Óleo', 1, 'xíc.')]).map(g => `<div class="rev-ing"><input value="${qtdTxt(g)}"><input value="${g.nome}">${g.est ? '<span class="etq ok">no estoque</span>' : '<span class="etq">novo</span>'}</div>`).join('')}
      <div class="rot" style="margin-top:10px"><span>Passos</span></div>
      <ol class="rev-passos"><li contenteditable>Bata no liquidificador as cenouras, os ovos e o óleo.</li><li contenteditable>Misture o açúcar e a farinha. <span class="etq">timer 40 min</span> Asse a 180 °C.</li><li contenteditable class="duvida">Cobertura: não estava clara no vídeo — confira.</li></ol>
      <div class="campo"><i data-lucide="link"></i><span class="rot">Fonte</span><span class="val">${fonte} · link guardado</span></div>
      <div class="campo"><i data-lucide="folder"></i><span class="rot">Coleção</span><span class="val">Doces · <span class="etq">quero testar</span></span></div>
    </div>
    <div class="dlg-rodape"><button class="botao secundario" data-acao="fechar">Descartar</button><button class="botao" data-salvo="Bolo de cenoura salvo no caderno">Salvar no caderno</button></div>`; }
  if (!d.open) d.showModal(); lucide.createIcons();
}
// Modo cozinha: tela cheia, tela acesa (Wake Lock), passo a passo, timers.
function modoCozinha(id, passo = 0) {
  const r = recDe(id), p = r.passos[passo], ult = passo === r.passos.length - 1;
  let el = document.querySelector('.cozinha'); if (!el) { el = document.createElement('div'); el.className = 'cozinha'; document.body.append(el); }
  el.innerHTML = `<header><span>${r.nome}</span><span class="acesa"><i data-lucide="sun"></i>Tela acesa</span><button data-sair-cozinha aria-label="Sair"><i data-lucide="x"></i></button></header>
    <div class="passo-n titulo">${passo + 1}<small>/${r.passos.length}</small></div>
    <p class="passo-t">${p.t}</p>
    <div class="passo-ing">${r.ing.filter(g => p.t.toLowerCase().includes(g.nome.split(' ')[0].toLowerCase().slice(0, 5))).map(g => `<span>${qtdTxt(g)} ${g.nome.toLowerCase()}</span>`).join('')}</div>
    ${p.timer ? `<button class="timer" data-timer="${p.timer}"><i data-lucide="timer"></i><b>${String(p.timer).padStart(2, '0')}:00</b><small>tocar para iniciar</small></button>` : ''}
    <footer><button ${passo ? `data-passo="${id}:${passo - 1}"` : 'disabled'}><i data-lucide="arrow-left"></i>Anterior</button>
      ${ult ? `<button class="fim" data-cozinhei="${id}"><i data-lucide="check"></i>Cozinhei</button>` : `<button class="fim" data-passo="${id}:${passo + 1}">Próximo<i data-lucide="arrow-right"></i></button>`}</footer>
    <div class="barra-passos">${r.passos.map((_, k) => `<i class="${k <= passo ? 'on' : ''}"></i>`).join('')}</div>`;
  lucide.createIcons();
}
let timerInt;
function iniciarTimer(btn, min) { let s = min * 60; clearInterval(timerInt); btn.classList.add('rodando');
  timerInt = setInterval(() => { s -= 1; btn.querySelector('b').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; btn.querySelector('small').textContent = 'rodando · avisa no fim'; if (s <= 0) clearInterval(timerInt); }, 1000); }
// "Cozinhei": lista pré-marcada para baixar o estoque; confirma. Lote: porções → preenche dias + entra no estoque.
function abrirCozinhei(id) {
  const r = recDe(id), f = (E.porcoes || r.porcoes) / r.porcoes;
  document.querySelector('.cozinha')?.remove();
  dlg().innerHTML = `<div class="dlg-topo"><span class="titulo" style="font-size:34px">Cozinhei: ${r.nome}</span><button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <div class="rot"><span>Baixar do estoque</span><span>desmarque o que não usou</span></div>
    <div class="baixa">${r.ing.map(g => { const e = g.est && estDe(g.est);
      return `<label class="b-item${e ? '' : ' fora'}"><input type="checkbox" ${e && e.q > 0 ? 'checked' : ''} ${e ? '' : 'disabled'}><span>${g.nome}</span><span class="suave">${qtdTxt(g, f)}</span>
        <span class="b-resta">${!e ? 'não está no estoque' : e.q === 0 ? 'já tinha acabado' : `fica ${Math.max(0, e.q - (g.un === e.un ? g.q * f : 1))} ${e.un}`}</span></label>`; }).join('')}</div>
    <div class="lote-box"><div class="rot" style="margin:0"><span>Fez um lote?</span></div>
      <div class="lote-l"><span>Rendeu</span><span class="segmentos mini"><button>1</button><button>2</button><button aria-pressed="true">4</button><button>6</button></span><span>porções. Comi 1 agora; as outras 3 vão para</span></div>
      <div class="lote-dias">${['qui 10', 'sex 11', 'sáb 12'].map(d => `<span class="chip" style="background:var(--casa)"><i data-lucide="box"></i>almoço ${d}</span>`).join('')}<span class="chip"><i data-lucide="refrigerator"></i>geladeira, vence 12/12</span></div></div>
    <div class="dlg-rodape"><button class="botao secundario" data-acao="fechar">Cancelar</button><button class="botao" data-salvo="Estoque baixado · 3 marmitas na semana">Confirmar</button></div>`;
  dlg().showModal(); lucide.createIcons();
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
      <a href="#" data-aviso="Início ganha: pendências vencendo hoje e as refeições do dia"><i data-lucide="house"></i>Início</a>
      <a href="#" data-aviso="Agenda ganha as camadas Casa e Refeições"><i data-lucide="calendar"></i>Agenda</a>
      <button class="mais" data-acao="criar" aria-label="Criar"><i data-lucide="plus"></i></button>
      <a href="#" data-aviso="Finanças já existe"><i data-lucide="wallet"></i><span>Finanças</span></a>
      <button data-acao="tudo"><i data-lucide="layout-grid"></i>Tudo</button>
    </nav>
  </div>
  <dialog class="busca"><input placeholder="Buscar no Nucleus" aria-label="Buscar"><ul></ul></dialog>
  <dialog class="criar"></dialog>`);

  setTimeout(() => {
    document.querySelectorAll('.lateral .item').forEach(a => {
      const nome = a.querySelector('.rotulo').textContent, aqui = { 'Pendências': 'casa', 'Cardápio e receitas': 'receitas' }[nome];
      a.classList.toggle('ativo', !!aqui && (aqui === 'casa' ? ['casa', 'mercado', 'estoque'] : ['receitas', 'semana']).includes(E.aba));
      if (aqui || ['Início', 'Agenda', 'Tarefas', 'Finanças'].includes(nome)) { a.removeAttribute('data-breve'); a.querySelector('.breve')?.remove(); }
      if (aqui) a.dataset.aba = aqui; else if (['Início', 'Agenda', 'Tarefas', 'Finanças'].includes(nome)) a.dataset.aviso = `${nome} já existe; este protótipo é só Casa e Cozinha`;
    });
    render();
  });

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-aba],[data-aviso],[data-acao="criar"],[data-editor],[data-comodo],[data-rotina],[data-pend],[data-feita],[data-status],[data-salvo],[data-mk],[data-guardar],[data-guardou],[data-offline],[data-est],[data-receita],[data-voltar],[data-porc],[data-cozinha],[data-sair-cozinha],[data-passo],[data-timer],[data-cozinhei],[data-importar],[data-imp],[data-imp-rev],[data-pag],[data-criar-tipo],[data-novo-comodo],[data-d]');
    if (!el || el.closest('.planta.edit') && el.matches('[data-comodo]')) return;
    const ds = el.dataset;
    if (el.matches('[data-acao="criar"]')) { e.stopImmediatePropagation(); e.preventDefault();
      return E.aba === 'mercado' ? abrirCriarMercado() : E.aba === 'receitas' ? abrirImportar() : abrirCriar(); }
    e.preventDefault();
    if (ds.aba) { el.closest('dialog')?.close(); html.classList.remove('tudo-aberto'); E.aba = ds.aba; E.receita = null; E.editor = false; render(); scrollTo(0, 0); }
    if (ds.aviso) aviso(ds.aviso);
    if (ds.editor != null) { E.editor = !E.editor; render(); }
    if (ds.novoComodo != null) { COMODOS.push({ id: 'novo' + COMODOS.length, nome: 'Escritório', x: 0, y: 0, w: 3, h: 3, icone: 'monitor' }); E.comodo = COMODOS.at(-1).id; render(); }
    if (ds.comodo) { E.comodo = E.comodo === ds.comodo ? null : ds.comodo; render(); }
    if (ds.rotina) abrirRotina(+ds.rotina);
    if (ds.pend) abrirPendencia(+ds.pend);
    if (ds.feita) { const r = ROTINAS.find(r => r.id === +ds.feita); r.ultima = HOJE; dlg().close(); render(); aviso(`${r.nome}: feita hoje. Próxima em ${r.cada} dias`); }
    if (ds.status) { const [id, st] = ds.status.split(':'); const p = PENDENCIAS.find(p => p.id === +id); if (p) p.status = st;
      el.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === el)); render(); }
    if (ds.salvo) { dlg().close(); aviso(ds.salvo); }
    if (ds.mk) { const l = LISTA.find(l => l.id === +ds.mk); l.feito = !l.feito; if (OFF.ligado) OFF.fila++; render(); }
    if (ds.guardar != null) abrirGuardar();
    if (ds.guardou != null) { const n = LISTA.filter(l => l.feito).length; LISTA = LISTA.filter(l => !l.feito); dlg().close(); render(); aviso(`${n} itens no estoque`); }
    if (ds.offline != null) { OFF.ligado = !OFF.ligado; if (!OFF.ligado && OFF.fila) aviso(`${OFF.fila} marcações sincronizadas`); if (!OFF.ligado) OFF.fila = 0; render(); }
    if (ds.est) { const [id, acao] = ds.est.split(':'); const x = estDe(id);
      if (acao === 'mais') x.q += x.un === 'g' || x.un === 'ml' ? 100 : 1;
      if (acao === 'menos') x.q = Math.max(0, x.q - (x.un === 'g' || x.un === 'ml' ? 100 : 1));
      if (acao === 'acabando' || acao === 'acabou' || x.q === 0) { x.est = x.q === 0 ? 'acabou' : acao;
        if (!LISTA.some(l => l.est === id)) LISTA.push({ id: Date.now(), nome: x.nome, q: '1 un', corredor: 'Mercearia', de: `${x.est} no estoque`, est: id });
        aviso(`${x.nome} foi para a lista do mercado`); }
      render(); }
    if (ds.receita) { E.receita = ds.receita; E.porcoes = null; E.aba = 'receitas'; render(); scrollTo(0, 0); }
    if (ds.voltar != null) { E.receita = null; render(); }
    if (ds.porc) { const r = recDe(E.receita); E.porcoes = Math.max(1, (E.porcoes || r.porcoes) + +ds.porc); render(); }
    if (ds.cozinha) { modoCozinha(ds.cozinha); }
    if (ds.sairCozinha != null) document.querySelector('.cozinha')?.remove();
    if (ds.passo) { const [id, n] = ds.passo.split(':'); modoCozinha(id, +n); }
    if (ds.timer) iniciarTimer(el, +ds.timer);
    if (ds.cozinhei) abrirCozinhei(ds.cozinhei);
    if (ds.importar != null) { if (!dlg().open) abrirImportar(); else abrirImportar(); }
    if (ds.imp) abrirImportar(ds.imp === 'Instagram' ? 'planoB' : ds.imp === 'manual' ? 'revisar' : 'lendo', ds.imp);
    if (ds.impRev) abrirImportar('lendo', ds.impRev);
    if (ds.pag) { E.pag = Math.max(0, Math.min(RECEITAS.length - 1, E.pag + +ds.pag)); render(); }
    if (ds.criarTipo) ds.criarTipo === "mercado" ? abrirCriarMercado() : abrirCriar();
    if (ds.d) D.clique?.(el);
  }, true);
  document.querySelector('dialog.criar').addEventListener('click', e => { if (e.target.tagName === 'DIALOG') e.target.close(); });
  matchMedia('(max-width: 700px)').addEventListener('change', render);
});
