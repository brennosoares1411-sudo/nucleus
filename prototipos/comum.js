// Comportamento comum dos 3 protótipos da fase 0. Cada HTML traz só marcação e estilo.
// ponytail: protótipo descartável; nada aqui vai para o app real.

const AREAS = [
  { id: 'hoje', nome: 'Hoje', itens: [['Início', 'house', true], ['Agenda', 'calendar'], ['Tarefas', 'circle-check']] },
  { id: 'casa', nome: 'Casa', itens: [['Pendências', 'wrench'], ['Cardápio e receitas', 'chef-hat'], ['Guarda-roupa', 'shirt'], ['Documentos', 'file-text']] },
  { id: 'dinheiro', nome: 'Dinheiro', itens: [['Finanças', 'wallet'], ['Wishlist', 'gift']] },
  { id: 'eu', nome: 'Eu', itens: [['Diário', 'book-open'], ['Anotações', 'sticky-note'], ['Treino', 'dumbbell']] },
  { id: 'cultura', nome: 'Cultura', itens: [['Filmes e séries', 'clapperboard'], ['Música', 'music'], ['Livros', 'book']] },
  { id: 'mundo', nome: 'Mundo', itens: [['Pessoas', 'users'], ['Lugares', 'map-pin']] },
];

// Dia fictício: quinta, 3 de dezembro, agora 14:20. inicio/fim em horas decimais.
const AGORA = 14 + 20 / 60;
const DIA = [
  { inicio: 7, fim: 8, titulo: 'Treino de pernas', detalhe: 'Academia do bairro', area: 'eu', tipo: 'Treino', icone: 'dumbbell' },
  { inicio: 9, fim: 9.5, titulo: 'Pagar a conta de luz', detalhe: 'R$ 182,40', area: 'dinheiro', tipo: 'Conta', icone: 'receipt' },
  { inicio: 12.5, fim: 13.5, titulo: 'Risoto de cogumelos', detalhe: 'Almoço', area: 'casa', tipo: 'Refeição', icone: 'utensils' },
  { inicio: 15, fim: 15.75, titulo: 'Trocar o filtro da água', detalhe: 'Cozinha', area: 'casa', tipo: 'Casa', icone: 'wrench' },
  { inicio: 16.5, fim: 17, titulo: 'Ligar para a clínica', detalhe: 'Remarcar a consulta', area: 'hoje', tipo: 'Tarefa', icone: 'circle-check' },
  { inicio: 19.5, fim: 22, titulo: 'Jantar com a Marina', detalhe: 'Bar Esquina, Pinheiros', area: 'mundo', tipo: 'Evento', icone: 'wine' },
  { inicio: 22.5, fim: 23.25, titulo: 'Os Faroleiros, episódio 6', detalhe: 'Episódio novo', area: 'cultura', tipo: 'Série', icone: 'clapperboard' },
];
const hora = h => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

const params =new URLSearchParams(location.search);
const html = document.documentElement;
const embutido = params.has('embed');

// Tema: começa pelo sistema, a barra do protótipo alterna.
html.dataset.tema = params.get('tema') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro');
if (embutido) html.classList.add('embutido');
if (params.get('recolhida')) html.classList.add('recolhida');

function montarNav() {
  document.querySelectorAll('[data-nav]').forEach(alvo => {
    alvo.innerHTML = AREAS.map(a => `
      <div class="area" data-area="${a.id}" style="--cor: var(--${a.id})">
        <h3 class="area-nome"><span class="area-ponto"></span><span class="rotulo">${a.nome}</span></h3>
        <ul>${a.itens.map(([nome, icone, ativo]) => `
          <li><a href="#" class="item${ativo ? ' ativo' : ''}" title="${nome}" ${ativo ? '' : 'data-breve'}>
            <i data-lucide="${icone}"></i><span class="rotulo">${nome}</span>${ativo ? '' : '<small class="breve">em breve</small>'}
          </a></li>`).join('')}
        </ul>
      </div>`).join('');
  });
}

function aviso(texto) {
  let t = document.querySelector('.aviso');
  if (!t) { t = document.createElement('div'); t.className = 'aviso'; document.body.append(t); }
  t.textContent = texto;
  t.classList.remove('visivel'); void t.offsetWidth; t.classList.add('visivel');
  clearTimeout(aviso.t); aviso.t = setTimeout(() => t.classList.remove('visivel'), 1800);
}

function montarBusca() {
  const dlg = document.querySelector('dialog.busca');
  if (!dlg) return;
  const entrada = dlg.querySelector('input');
  const lista = dlg.querySelector('ul');
  const todos = AREAS.flatMap(a => a.itens.map(([nome, icone, ativo]) => ({ nome, icone, area: a.nome, id: a.id, ativo })));
  const render = () => {
    const q = entrada.value.trim().toLowerCase();
    const r = todos.filter(i => !q || (i.nome + ' ' + i.area).toLowerCase().includes(q));
    lista.innerHTML = r.length ? r.map(i => `<li><a href="#" style="--cor: var(--${i.id})" ${i.ativo ? '' : 'data-breve'}>
      <i data-lucide="${i.icone}"></i><span>${i.nome}</span><small>${i.ativo ? i.area : 'em breve'}</small></a></li>`).join('')
      : `<li class="vazio">Nada com "${entrada.value}". A busca vai cobrir os registros de cada módulo quando ele chegar.</li>`;
    lucide.createIcons();
  };
  entrada.addEventListener('input', render);
  const abrir = () => { entrada.value = ''; render(); dlg.showModal(); entrada.focus(); };
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); abrir(); } });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  return abrir;
}

function modoIphone(ligar) {
  html.classList.toggle('modo-iphone', ligar);
  let palco = document.querySelector('.palco-iphone');
  if (!ligar) { palco?.remove(); return; }
  palco = document.createElement('div');
  palco.className = 'palco-iphone';
  palco.innerHTML = `<div class="iphone"><iframe title="Visualização iPhone" src="${location.pathname}?embed=1&tema=${html.dataset.tema}"></iframe></div>`;
  document.body.append(palco);
  const ajustar = () => palco.firstElementChild.style.transform = `scale(${Math.min(1, (innerHeight - 72) / 844)})`;
  ajustar(); addEventListener('resize', ajustar);
}

function montarBarraProtótipo() {
  if (embutido) return;
  const b = document.createElement('div');
  b.className = 'barra-prototipo';
  b.innerHTML = `
    <span class="nome-direcao">${document.body.dataset.direcao || ''}</span>
    <button data-acao="iphone"><i data-lucide="smartphone"></i><span>iPhone</span></button>
    <button data-acao="tema"><i data-lucide="sun-moon"></i><span>Tema</span></button>
    <a href="index.html"><i data-lucide="layout-grid"></i><span>Direções</span></a>`;
  document.body.append(b);
}

document.addEventListener('DOMContentLoaded', () => {
  montarNav();
  montarBarraProtótipo();
  const abrirBusca = montarBusca();
  lucide.createIcons();

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-acao], [data-breve]');
    if (!el) return;
    e.preventDefault();
    if (el.hasAttribute('data-breve')) {
      const nome = el.querySelector('span, .rotulo')?.textContent || 'Este módulo';
      document.querySelector('dialog.busca')?.close();
      html.classList.remove('tudo-aberto');
      return aviso(`${nome} chega numa próxima fase`);
    }
    const acao = el.dataset.acao;
    if (acao === 'tema') {
      html.dataset.tema = html.dataset.tema === 'escuro' ? 'claro' : 'escuro';
      const f = document.querySelector('.palco-iphone iframe');
      if (f) f.src = `${location.pathname}?embed=1&tema=${html.dataset.tema}`;
    }
    if (acao === 'iphone') modoIphone(!html.classList.contains('modo-iphone'));
    if (acao === 'recolher') html.classList.toggle('recolhida');
    if (acao === 'busca') abrirBusca?.();
    if (acao === 'tudo') html.classList.toggle('tudo-aberto');
    if (acao === 'criar') document.querySelector('dialog.criar')?.showModal();
    if (acao === 'fechar') el.closest('dialog')?.close();
    if (acao === 'inicio') html.classList.remove('tudo-aberto');
  });
  document.querySelector('dialog.criar')?.addEventListener('click', e => { if (e.target.tagName === 'DIALOG') e.target.close(); });
});
