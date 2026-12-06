// Fase 6 · base dos protótipos. Carregar ANTES de ../comum.js. Dados fictícios.
// ponytail: protótipo descartável; a regra real (há quanto tempo, sorteio, queda de preço) vai para lib/ com teste.
const HOJE = new Date(2026, 11, 9);
const d = (m, dia, a = 2026) => new Date(a, m - 1, dia);
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dm = x => `${x.getDate()} ${MESES[x.getMonth()]}`;
const diasDesde = x => Math.round((HOJE - x) / 864e5);
const ha = x => { if (!x) return 'sem encontro anotado'; const n = diasDesde(x); return n < 1 ? 'hoje' : n === 1 ? 'ontem' : n < 45 ? `há ${n} dias` : `há ${Math.round(n / 30)} meses`; };
const reais = v => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: v % 1 ? 2 : 0 });
const ic = n => `<i data-lucide="${n}"></i>`;

const E = { aba: null };
const TELAS = {};
const dlg = () => document.querySelector('dialog.criar');
const abrir = (titulo, corpo) => {
  dlg().innerHTML = `<div class="dlg-topo"><h2 class="titulo dlg-titulo">${titulo}</h2><button class="btn-ic" data-acao="fechar" aria-label="Fechar">${ic('x')}</button></div>${corpo}`;
  if (!dlg().open) dlg().showModal();
  dlg().scrollTop = 0; lucide.createIcons();
};
const CLIQUES = [];
function render() {
  const P = window.PAGINA;
  document.getElementById('tela').innerHTML = `<div class="cab-fin"><h1 class="titulo pagina-titulo">${P.titulo}<span>.</span></h1>
    <div class="abas">${P.abas.map(([id, nome]) => `<button data-aba="${id}" aria-pressed="${E.aba === id}">${nome}</button>`).join('')}</div>
    <div class="cab-acoes"><button class="btn-hoje" data-novo>${P.novo}</button></div></div>${TELAS[E.aba]()}`;
  lucide.createIcons();
}

document.addEventListener('DOMContentLoaded', () => {
  const item = (i, t, extra = '') => `<a href="#" ${extra} data-aviso="${t} já existe; este protótipo é só ${window.PAGINA.titulo}">${ic(i)}${t}</a>`;
  document.body.insertAdjacentHTML('afterbegin', `<div class="app"><aside class="lateral">
    <div class="topo-lateral"><span class="marca"><span class="rotulo">Nucleus</span><b>N</b></span><button class="btn-recolher" data-acao="recolher" aria-label="Recolher menu">${ic('panel-left-close')}</button></div>
    <button class="campo-busca" data-acao="busca">${ic('search')}<span>Buscar</span><kbd>Ctrl K</kbd></button><nav data-nav></nav></aside><main id="tela"></main></div>
    <nav class="barra-inferior">${item('house', 'Início')}${item('calendar', 'Agenda')}<button class="mais" data-novo aria-label="Criar">${ic('plus')}</button>${item('wallet', 'Finanças')}<button data-acao="tudo">${ic('layout-grid')}Tudo</button></nav>
    <dialog class="busca"><input placeholder="Buscar no Nucleus" aria-label="Buscar"><ul></ul></dialog><dialog class="criar"></dialog>`);
  E.aba = window.PAGINA.abas[0][0];
});
// Depois do comum.js ter montado o menu.
addEventListener('load', () => {
  document.querySelectorAll('.lateral .item').forEach(a => {
    const meu = a.title === window.PAGINA.titulo;
    a.classList.toggle('ativo', meu);
    if (meu) { a.removeAttribute('data-breve'); a.querySelector('.breve')?.remove(); }
  });
  render();
  document.querySelector('dialog.criar').addEventListener('click', e => { if (e.target.tagName === 'DIALOG') e.target.close(); });
  document.addEventListener('click', e => {
    const av = e.target.closest('[data-aviso]');
    if (av) { e.preventDefault(); return aviso(av.dataset.aviso); }
    if (e.target.closest('[data-novo]')) return window.PAGINA.criar();
    const aba = e.target.closest('[data-aba]');
    if (aba) { E.aba = aba.dataset.aba; return render(); }
    CLIQUES.some(f => f(e.target));
  });
});
