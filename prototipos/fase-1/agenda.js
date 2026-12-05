// Fase 1 · base comum dos 3 protótipos de Agenda e Tarefas.
// ponytail: protótipo descartável; dados fictícios, nada vai para o app real (o parser real fica em lib/ com teste).
// Carregar ANTES de ../comum.js: o casco é injetado antes de comum.js montar o menu.

const HOJE = new Date(2026, 11, 4); // sexta, 4 de dezembro de 2026
const AGORA_H = 14 + 20 / 60;
const SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const dataDe = d => new Date(2026, 11, 4 + d);
const offsetDe = dt => Math.round((dt - HOJE) / 864e5);
const hh = h => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
const hCurta = h => h % 1 ? hh(h) : `${Math.floor(h)}h`;
const diaCurto = d => { const t = dataDe(d); return `${SEMANA[t.getDay()].slice(0, 3)}, ${t.getDate()} ${MESES[t.getMonth()].slice(0, 3)}`; };
const diaLongo = d => { const t = dataDe(d); return d === 0 ? 'Hoje' : d === 1 ? 'Amanhã' : d === -1 ? 'Ontem' : `${SEMANA[t.getDay()]}, ${t.getDate()} de ${MESES[t.getMonth()]}`; };
const segundaDe = d => d - ((dataDe(d).getDay() + 6) % 7);

// Cores do Google (paleta clara o bastante para texto preto, regra do Nucleus).
const AGENDAS = [
  { id: 'pessoal', nome: 'Pessoal', cor: '#039be5', ligada: true },
  { id: 'familia', nome: 'Família', cor: '#33b679', ligada: true },
  { id: 'pelada', nome: 'Pelada de quarta', cor: '#f6bf26', ligada: true },
  { id: 'feriados', nome: 'Feriados no Brasil', cor: '#7986cb', ligada: false },
];
const LISTAS = [
  { id: 'pessoal', nome: 'Pessoal', cor: '#5b8cff' },
  { id: 'casa', nome: 'Casa', cor: '#ffb51f' },
  { id: 'papelada', nome: 'Papelada', cor: '#2dd2bf' },
];
const CAMADAS = [
  { id: 'aniversarios', nome: 'Aniversários', cor: '#2dd2bf', ligada: true },
  { id: 'contas', nome: 'Contas', breve: 'Finanças' }, { id: 'documentos', nome: 'Documentos', breve: 'Documentos' },
  { id: 'treinos', nome: 'Treinos', breve: 'Treino' }, { id: 'casa', nome: 'Casa', breve: 'Pendências' },
  { id: 'refeicoes', nome: 'Refeições', breve: 'Cardápio' },
];

let ITENS = [];
let seq = 1;
const ev = (d, ini, fim, titulo, agenda, extra = {}) => ITENS.push({ id: seq++, tipo: 'evento', d, ini, fim, titulo, agenda, ...extra });
const tf = (d, ini, titulo, lista, extra = {}) => ITENS.push({ id: seq++, tipo: 'tarefa', d, ini, fim: ini == null ? null : ini + .5, titulo, lista, feito: false, ...extra });
const semanal = (d0, ...resto) => { for (let d = d0 - 35; d < 60; d += 7) ev(d, ...resto.slice(0, 4), { ...resto[4], repete: 'Toda semana' }); };

semanal(-4, 19, 20, 'Terapia', 'pessoal', { local: 'Consultório da Dra. Paula' });
semanal(-2, 20, 22, 'Pelada', 'pelada', { local: 'Quadra do Clube Pinheiros' });
semanal(2, 13, 16, 'Almoço de domingo', 'familia', { local: 'Casa da mãe' });
ev(-3, 12, 13, 'Almoço com a mãe', 'familia');
ev(-1, 9, 9.5, 'Consulta: dermatologista', 'pessoal', { local: 'Clínica Derma, Av. Paulista 900' });
ev(-1, 18.5, 19.5, 'Call com o Rafa', 'pessoal', { meet: 'meet.google.com/rfa-kpqz-tue' });
ev(-1, 18, 19, 'Aula de inglês', 'familia');
ev(0, 10, 11, 'Corte de cabelo', 'pessoal', { local: 'Barbearia Navalha' });
ev(0, 15, 16, 'Dentista', 'pessoal', { local: 'Clínica Sorriso, Rua Augusta 1200', lembrete: '30 min antes' });
ev(0, 19.5, 22, 'Jantar com a Marina', 'pessoal', { local: 'Bar Esquina, Pinheiros' });
ev(1, 11, 13, 'Feira com a Ana', 'familia');
ev(1, 16, 19, 'Festa do Lucas', 'pessoal', { convite: 'Lucas Andrade', resposta: null, local: 'Salão do prédio dele' });
ev(4, 18, 19, 'Entrevista do podcast', 'pessoal', { meet: 'meet.google.com/xyz-abcd-efg' });
ev(8, 21, 23.5, 'Show: Os Garotin', 'pessoal', { local: 'Audio Club' });
ev(12, 9, 12, 'Mutirão do condomínio', 'familia');
ev(20, 20, 23.5, 'Ceia de Natal', 'familia', { local: 'Casa da vó' });
ev(21, null, null, 'Natal', 'feriados');
ev(27, 21, 23.9, 'Réveillon na praia', 'pessoal', { local: 'Ubatuba' });
ev(1, null, null, 'Lucas, 31 anos', null, { camada: 'aniversarios' });
ev(15, null, null, 'Mãe, 62 anos', null, { camada: 'aniversarios' });
ev(-2, null, null, 'Ana, 28 anos', null, { camada: 'aniversarios' });

tf(-6, null, 'Renovar a CNH', 'papelada', { importante: true, notas: 'Agendar no Poupatempo' });
tf(-2, null, 'Devolver o livro da biblioteca', 'pessoal');
tf(0, 9, 'Responder o síndico', 'casa', { feito: true });
tf(0, 16.5, 'Ligar para a clínica', 'pessoal', { notas: 'Remarcar a consulta de janeiro', lembrete: 'Na hora' });
tf(0, null, 'Comprar ração do Thor', 'casa');
tf(0, null, 'Pagar o boleto da academia', 'pessoal', { importante: true, google: true });
tf(1, null, 'Lavar o carro', 'casa');
tf(3, 10, 'Agendar a revisão do carro', 'papelada');
tf(5, null, 'Comprar o presente da Marina', 'pessoal');
tf(-1, null, 'Separar roupa para doação', 'casa', { feito: true });
tf(-3, 8, 'Tomar a vacina da gripe', 'pessoal', { feito: true });
for (let d = -32; d < 60; d += 7) tf(d, null, 'Regar as plantas', 'casa', { repete: 'Toda segunda', feito: d < 0 });
['Trocar a lâmpada do banheiro', 'Organizar as fotos de 2026', 'Pesquisar seguro do carro', 'Consertar a gaveta da cozinha']
  .forEach((t, i) => tf(null, null, t, ['casa', 'pessoal', 'papelada', 'casa'][i]));

const agendaDe = i => AGENDAS.find(a => a.id === i.agenda);
const listaDe = i => LISTAS.find(l => l.id === i.lista);
const corDe = i => i.camada ? CAMADAS.find(c => c.id === i.camada).cor : i.tipo === 'tarefa' ? listaDe(i).cor : agendaDe(i).cor;
const visivel = i => i.tipo === 'tarefa' || (i.camada ? CAMADAS.find(c => c.id === i.camada).ligada : agendaDe(i).ligada);
const doDia = d => ITENS.filter(i => i.d === d && visivel(i));
const comHora = d => doDia(d).filter(i => i.ini != null).sort((a, b) => a.ini - b.ini);
const semHora = d => doDia(d).filter(i => i.ini == null);
const atrasadas = () => ITENS.filter(i => i.tipo === 'tarefa' && !i.feito && i.d != null && i.d < 0 && !i.repete);
const semData = () => ITENS.filter(i => i.tipo === 'tarefa' && i.d == null && !i.feito);

// Linguagem natural, sem IA. Versão de protótipo do parser que vai para lib/ com teste.
const DIAS_NL = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
function interpretar(texto) {
  let s = ' ' + texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() + ' ';
  const orig = ' ' + texto + ' ';
  const r = { d: null, ini: null, repete: null, importante: false, lista: null, pedacos: [] };
  const tirar = re => { const m = s.match(re); if (!m) return null; const ini = m.index, fim = ini + m[0].length;
    s = s.slice(0, ini) + ' '.repeat(m[0].length) + s.slice(fim); r.pedacos.push([ini, fim]); return m; };
  let m;
  if ((m = tirar(/ (?:toda|todo|todas|todos) (?:as |os )?(dia|semana|mes|segunda|terca|quarta|quinta|sexta|sabado|domingo)s?(?:-feira)? /)))
    { r.repete = m[1] === 'dia' ? 'Todo dia' : m[1] === 'semana' ? 'Toda semana' : m[1] === 'mes' ? 'Todo mês' : `Toda ${m[1].replace('terca', 'terça').replace('sabado', 'sábado')}`;
      if (DIAS_NL[m[1]] != null) r.d = (DIAS_NL[m[1]] - HOJE.getDay() + 7) % 7; }
  if (tirar(/ depois de amanha /)) r.d = 2;
  else if (tirar(/ amanha /)) r.d = 1;
  else if (tirar(/ hoje /)) r.d = 0;
  if ((m = tirar(/ (?:na |no |nesta |neste |proxima |proximo )?(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira)? /))) r.d = (DIAS_NL[m[1]] - HOJE.getDay() + 7) % 7;
  if ((m = tirar(/ (?:dia )?(\d{1,2})\/(\d{1,2}) /)) || (m = tirar(/ dia (\d{1,2}) /))) {
    const mes = m[2] ? +m[2] - 1 : HOJE.getMonth(); let alvo = new Date(2026, mes, +m[1]);
    if (alvo < HOJE) alvo = m[2] ? new Date(2027, mes, +m[1]) : new Date(2027, 0, +m[1]);
    r.d = offsetDe(alvo);
  }
  if (tirar(/ (?:ao |as |a )?meio-?dia /)) r.ini = 12;
  else if ((m = tirar(/ (?:as |a |ate )?(\d{1,2})(?:h(\d{2})?|:(\d{2}))(?:min)? /)) || (m = tirar(/ as (\d{1,2}) /)))
    r.ini = +m[1] + (+(m[2] || m[3] || 0)) / 60;
  if (tirar(/ (?:!|importante) /)) r.importante = true;
  if ((m = tirar(/ #(\w+) /))) r.lista = LISTAS.find(l => l.id.startsWith(m[1]))?.id || null;
  // Mesmo dia da semana e hora já passou: vai para a semana que vem.
  if (r.d === 0 && r.ini != null && r.ini <= AGORA_H && !/ hoje /.test(' ' + texto.toLowerCase() + ' ')) r.d = 7;
  r.titulo = s.split('').map((c, i) => r.pedacos.some(([a, b]) => i >= a && i < b) ? ' ' : orig[i]).join('')
    .replace(/\s+(de|na|no|em|as|às|para)\s*$/i, '').replace(/\s+/g, ' ').trim();
  r.titulo = r.titulo.charAt(0).toUpperCase() + r.titulo.slice(1);
  r.tipo = r.ini != null ? 'evento' : 'tarefa';
  return r;
}

// Estado e navegação
const E = { pagina: 'agenda', visao: 'semana', foco: 0, tarefas: 'hoje', gaveta: false };
const emIphone = () => matchMedia('(max-width: 700px)').matches;
if (new URLSearchParams(location.search).get('pagina')) E.pagina = new URLSearchParams(location.search).get('pagina');
if (new URLSearchParams(location.search).get('visao')) E.visao = new URLSearchParams(location.search).get('visao');

function ir(pagina, extra = {}) { Object.assign(E, { pagina }, extra); html.classList.remove('tudo-aberto'); render(); scrollTo(0, 0); }

function render() {
  if (emIphone() && E.visao === 'semana' && !E.forcarSemana) E.visao = 'dia';
  const tela = document.getElementById('tela');
  tela.dataset.tela = E.pagina + " " + E.visao;
  tela.innerHTML = E.pagina === 'inicio' ? D.inicio() : E.pagina === 'tarefas' ? D.tarefas() : cabecalhoAgenda() + `<div class="corpo-agenda">${D[E.visao]()}</div>`;
  document.querySelectorAll('[data-ir]').forEach(a => a.classList.toggle('ativo', a.dataset.ir === E.pagina));
  lucide.createIcons();
  D.depois?.();
  ligarArrastar();
}

function tituloPeriodo() {
  const t = dataDe(E.foco);
  if (E.visao === 'mes' || E.visao === 'lista') return `${MESES[t.getMonth()]}`;
  if (E.visao === 'dia') return diaLongo(E.foco);
  const s = dataDe(segundaDe(E.foco)), f = dataDe(segundaDe(E.foco) + 6);
  return s.getMonth() === f.getMonth() ? `${s.getDate()}–${f.getDate()} ${MESES[s.getMonth()].slice(0, 3)}` : `${s.getDate()} ${MESES[s.getMonth()].slice(0, 3)} – ${f.getDate()} ${MESES[f.getMonth()].slice(0, 3)}`;
}

function cabecalhoAgenda() {
  const v = (id, nome) => `<button aria-pressed="${E.visao === id}" data-visao="${id}">${nome}</button>`;
  return `<header class="cab-agenda">
    <div class="cab-linha">
      <h1 class="titulo pagina-titulo">${tituloPeriodo()}</h1>
      <div class="cab-acoes">
        <button class="btn-ic" data-passo="-1" aria-label="Anterior"><i data-lucide="chevron-left"></i></button>
        <button class="btn-hoje" data-passo="0">Hoje</button>
        <button class="btn-ic" data-passo="1" aria-label="Próximo"><i data-lucide="chevron-right"></i></button>
        <button class="btn-ic" data-abrir="agendas" aria-label="Agendas e camadas"><i data-lucide="layers"></i></button>
      </div>
    </div>
    <div class="cab-linha">
      <div class="segmentos">${v('dia', 'Dia')}${emIphone() ? '' : v('semana', 'Semana')}${v('mes', 'Mês')}${v('lista', 'Lista')}</div>
      <label class="nl-rapido"><i data-lucide="sparkle"></i><input placeholder='Criar: "dentista sexta 15h"' data-nl-rapido></label>
    </div>
  </header>`;
}

// Mês e lista: estrutura comum, cada direção estiliza.
function mesComum(chip, celula) {
  const t = dataDe(E.foco), primeiro = offsetDe(new Date(t.getFullYear(), t.getMonth(), 1));
  const ini = segundaDe(primeiro);
  let cel = '';
  for (let d = ini; d < ini + 42; d++) {
    const fora = dataDe(d).getMonth() !== t.getMonth();
    const itens = doDia(d).filter(i => !(i.tipo === 'tarefa' && i.feito)).sort((a, b) => (a.ini ?? -1) - (b.ini ?? -1));
    cel += `<div class="mes-dia${fora ? ' fora' : ''}${d === 0 ? ' hoje' : ''}${d < 0 ? ' passou' : ''}" data-dia="${d}">
      <button class="mes-num" data-ir-dia="${d}">${dataDe(d).getDate()}</button>
      ${celula ? celula(d) : itens.slice(0, 3).map(chip).join('') + (itens.length > 3 ? `<small class="mais-itens">+${itens.length - 3}</small>` : '')}</div>`;
  }
  return `<div class="mes"><div class="mes-sem">${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(s => `<span>${s}</span>`).join('')}</div><div class="mes-grade">${cel}</div></div>`;
}

function listaComum(linha) {
  let out = '';
  for (let d = E.foco - (E.foco === 0 ? 0 : 0); d < E.foco + 21; d++) {
    const itens = [...semHora(d), ...comHora(d)].filter(i => !(i.tipo === 'tarefa' && i.feito));
    if (!itens.length) continue;
    out += `<section class="lista-dia${d === 0 ? ' hoje' : ''}"><h3><b class="titulo">${dataDe(d).getDate()}</b><span>${diaLongo(d)}</span></h3><div>${itens.map(linha).join('')}</div></section>`;
  }
  return `<div class="lista">${out}</div>`;
}

// Gaveta "Sem data": tarefas arrastáveis para o calendário
function gavetaSemData(classe = '') {
  return `<aside class="gaveta ${classe}"><h3 class="titulo">Sem data <small>${semData().length}</small></h3>
    <p class="dica">Arraste para um dia ou horário.</p>
    ${semData().map(i => `<div class="tarefa-arrastavel" draggable="true" data-arrasta="${i.id}" style="--cor:${corDe(i)}"><i data-lucide="grip-vertical"></i><span>${i.titulo}</span></div>`).join('')}</aside>`;
}

function ligarArrastar() {
  document.querySelectorAll('[data-arrasta]').forEach(el => el.addEventListener('dragstart', e => e.dataTransfer.setData('text', el.dataset.arrasta)));
  document.querySelectorAll('[data-dia]').forEach(alvo => {
    alvo.addEventListener('dragover', e => { e.preventDefault(); alvo.classList.add('sobre'); });
    alvo.addEventListener('dragleave', () => alvo.classList.remove('sobre'));
    alvo.addEventListener('drop', e => {
      e.preventDefault();
      const it = ITENS.find(i => i.id === +e.dataTransfer.getData('text'));
      if (!it) return;
      it.d = +alvo.dataset.dia;
      if (alvo.dataset.pxh) { const r = alvo.getBoundingClientRect(); const pxh = +alvo.dataset.pxh || r.width / (24 - +alvo.dataset.h0);
        const h = +alvo.dataset.h0 + (alvo.dataset.eixo === 'x' ? (e.clientX - r.left) : (e.clientY - r.top)) / pxh;
        it.ini = Math.max(0, Math.min(23.5, Math.round(h * 2) / 2)); it.fim = it.ini + .5; }
      render(); aviso(`${it.titulo}: ${diaCurto(it.d)}${it.ini != null ? ' às ' + hh(it.ini) : ''}`);
    });
  });
}

// Diálogo de criação/detalhe (o mesmo para o "+", a Agenda e o clique num item)
function abrirItem(it, textoInicial = '', tipo) {
  const dlg = document.querySelector('dialog.criar');
  const novo = !it;
  const nl = interpretar(textoInicial);
  if (tipo) nl.tipo = tipo;
  it = it || { tipo: nl?.tipo || 'tarefa', titulo: nl?.titulo || '', d: nl?.d ?? null, ini: nl?.ini ?? null, fim: nl?.ini != null ? nl.ini + 1 : null,
    repete: nl?.repete, importante: nl?.importante, lista: nl?.lista || 'pessoal', agenda: 'pessoal' };
  const ehTarefa = it.tipo === 'tarefa';
  const cor = corDe({ ...it, camada: it.camada, agenda: it.agenda || 'pessoal', lista: it.lista || 'pessoal' });
  const campo = (ic, rot, val, vazio) => `<div class="campo${val ? '' : ' vazio'}"><i data-lucide="${ic}"></i><span class="rot">${rot}</span><span class="val">${val || vazio || 'Adicionar'}</span></div>`;
  const quando = it.d == null ? '' : `${diaCurto(it.d)}${it.ini != null ? ` · ${hh(it.ini)}${it.fim ? '–' + hh(it.fim) : ''}` : ''}`;
  dlg.innerHTML = `
    <div class="dlg-topo" style="--cor:${cor}">
      <div class="tipo-seg segmentos">
        <button aria-pressed="${!ehTarefa}" data-tipo="evento">Evento</button><button aria-pressed="${ehTarefa}" data-tipo="tarefa">Tarefa</button>
      </div>
      <button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button>
    </div>
    ${novo ? `<input class="nl-grande" placeholder='Escreva: "dentista sexta 15h"' value="${textoInicial.replace(/"/g, '&quot;')}" data-nl>` : `<h2 class="titulo dlg-titulo">${it.titulo}</h2>`}
    <div class="nl-previa" data-previa>${novo ? previa(nl) : ''}</div>
    ${it.convite ? `<div class="convite"><span><b>${it.convite}</b> convidou você</span><div class="segmentos">${['Sim', 'Talvez', 'Não'].map(x => `<button aria-pressed="${it.resposta === x}" data-responder="${x}" data-id="${it.id}">${x}</button>`).join('')}</div></div>` : ''}
    <div class="campos">
      ${campo('clock', 'Quando', quando, ehTarefa ? 'Sem data' : 'Escolher')}
      ${ehTarefa ? campo('flag', 'Prazo', '', 'Sem prazo') + campo('star', 'Prioridade', it.importante ? 'Importante' : 'Normal')
        + campo('list', 'Lista', `<span class="bolinha" style="--cor:${listaDe({ lista: it.lista || 'pessoal' }).cor}"></span>${listaDe({ lista: it.lista || 'pessoal' }).nome}`)
        + campo('calendar-sync', 'No Google', it.google ? 'Sim, na agenda Pessoal' : 'Não', '')
        : campo('calendar', 'Agenda', `<span class="bolinha" style="--cor:${cor}"></span>${it.camada ? 'Aniversários (camada)' : agendaDe({ agenda: it.agenda || 'pessoal' }).nome}`)
        + campo('map-pin', 'Local', it.local) + campo('video', 'Meet', it.meet ? `<a href="#">${it.meet}</a>` : '', 'Adicionar Google Meet') + campo('users', 'Convidados', it.convite ? `${it.convite} (organizador), você` : '')}
      ${campo('repeat', 'Repetição', it.repete, 'Não repete')}
      ${campo('bell', 'Lembrete', it.lembrete || (it.ini != null ? '10 min antes' : ''), 'Sem lembrete')}
      ${campo('align-left', 'Notas', it.notas)}
      ${campo('paperclip', 'Anexo', '')}
      ${campo('user-round', 'Pessoa ou lugar', '', 'Ligar a uma pessoa ou lugar')}
    </div>
    <div class="dlg-rodape">
      ${novo ? '' : `<button class="botao secundario" data-excluir="${it.id}"><i data-lucide="trash-2"></i>Excluir</button>`}
      ${!novo && ehTarefa ? `<button class="botao secundario" data-concluir="${it.id}"><i data-lucide="check"></i>${it.feito ? 'Reabrir' : 'Concluir'}</button>` : ''}
      <button class="botao" data-salvar>${novo ? 'Criar' : 'Salvar'}</button>
    </div>
    ${novo ? `<div class="outros"><span>Ou criar em outro módulo</span><div>${[['Gasto', 'receipt', 'dinheiro'], ['Anotação', 'sticky-note', 'eu'], ['Mercado', 'shopping-basket', 'casa']]
      .map(([n, ic, a]) => `<a href="#" data-breve style="--cor:var(--${a})"><i data-lucide="${ic}"></i><span>${n}</span></a>`).join('')}</div></div>` : ''}`;
  dlg._item = it; dlg._novo = novo;
  if (!dlg.open) dlg.showModal();
  lucide.createIcons();
  const entrada = dlg.querySelector('[data-nl]');
  if (entrada) { entrada.focus(); entrada.setSelectionRange(999, 999); dlg._nl = nl;
    entrada.oninput = () => abrirItem(null, entrada.value, tipo); }
}

function previa(r) {
  if (!r || !r.titulo && r.d == null && r.ini == null) return '<span class="dica">Data, hora, "toda segunda", "!" para importante e "#casa" para a lista são reconhecidos.</span>';
  const chips = [[r.tipo === 'evento' ? 'calendar' : 'circle-check', r.tipo === 'evento' ? 'Evento' : 'Tarefa'], ['type', r.titulo || 'Sem título']];
  if (r.d != null) chips.push(['calendar-days', diaLongo(r.d) + (r.d === 0 || r.d === 1 ? ', ' + diaCurto(r.d).split(', ')[1] : '')]);
  if (r.ini != null) chips.push(['clock', r.tipo === 'evento' ? `${hh(r.ini)}–${hh(r.ini + 1)}` : hh(r.ini)]);
  if (r.repete) chips.push(['repeat', r.repete]);
  if (r.importante) chips.push(['star', 'Importante']);
  if (r.lista) chips.push(['list', LISTAS.find(l => l.id === r.lista).nome]);
  return chips.map(([ic, t]) => `<span class="chip"><i data-lucide="${ic}"></i>${t}</span>`).join('') + '<span class="fuso">Horário de Brasília</span>';
}

function painelAgendas() {
  const dlg = document.querySelector('dialog.agendas');
  const linha = (x, tipo) => `<label class="ag-linha${x.breve ? ' breve-ag' : ''}"><input type="checkbox" ${x.ligada ? 'checked' : ''} ${x.breve ? 'disabled' : ''} data-ligar="${tipo}:${x.id}">
    <span class="bolinha" style="--cor:${x.cor || 'var(--linha)'}"></span><span>${x.nome}</span>${x.breve ? `<small>chega com ${x.breve}</small>` : ''}</label>`;
  dlg.innerHTML = `<div class="dlg-topo"><h2 class="titulo">Agendas e camadas</h2><button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <h3>Google · brennosoares1411@gmail.com</h3>${AGENDAS.map(a => linha(a, 'ag')).join('')}
    <h3>Camadas do Nucleus</h3>${CAMADAS.map(c => linha(c, 'cam')).join('')}
    <h3>Notificações</h3>${[['Compromissos', true], ['Tarefas com hora', true]].map(([n, l]) => `<label class="ag-linha"><input type="checkbox" ${l ? 'checked' : ''}><span>${n}</span></label>`).join('')}`;
  dlg.showModal(); lucide.createIcons();
}

function salvar() {
  const dlg = document.querySelector('dialog.criar');
  if (dlg._novo) {
    const r = dlg._nl || interpretar(dlg.querySelector('[data-nl]')?.value || '');
    const tipo = dlg._item.tipo;
    if (!r.titulo) return aviso('Escreva um título');
    if (tipo === 'evento') ev(r.d ?? 0, r.ini ?? 9, (r.ini ?? 9) + 1, r.titulo, 'pessoal', { repete: r.repete });
    else tf(r.d, r.ini, r.titulo, r.lista || 'pessoal', { importante: r.importante, repete: r.repete });
    aviso(`${tipo === 'evento' ? 'Evento' : 'Tarefa'} criado${tipo === 'evento' ? '' : 'a'}: ${r.titulo}`);
    if (r.d != null) E.foco = r.d;
  }
  dlg.close(); render();
}

document.addEventListener('DOMContentLoaded', () => {
  // Casco: menu, conteúdo, barra do iPhone e diálogos (comum.js monta o menu em seguida).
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
      <a href="#" data-ir="inicio"><i data-lucide="house"></i>Início</a>
      <a href="#" data-ir="agenda"><i data-lucide="calendar"></i>Agenda</a>
      <button class="mais" data-acao="criar" aria-label="Criar"><i data-lucide="plus"></i></button>
      <a href="#" data-breve><i data-lucide="wallet"></i><span>Finanças</span></a>
      <button data-acao="tudo"><i data-lucide="layout-grid"></i>Tudo</button>
    </nav>
  </div>
  <dialog class="busca"><input placeholder="Buscar no Nucleus" aria-label="Buscar"><ul></ul></dialog>
  <dialog class="criar"></dialog><dialog class="agendas"></dialog>`);

  setTimeout(() => { // depois do montarNav do comum.js
    document.querySelectorAll('.lateral .item').forEach(a => {
      const nome = a.querySelector('.rotulo').textContent;
      const alvo = { 'Início': 'inicio', 'Agenda': 'agenda', 'Tarefas': 'tarefas' }[nome];
      if (!alvo) return;
      a.removeAttribute('data-breve'); a.querySelector('.breve')?.remove(); a.dataset.ir = alvo;
    });
    render();
  });

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-ir], [data-visao], [data-passo], [data-ir-dia], [data-abrir], [data-item], [data-check], [data-tipo], [data-salvar], [data-excluir], [data-concluir], [data-responder], [data-ver-tarefas], [data-acao="criar"], [data-ligar], [data-gaveta]');
    if (!el) return;
    const ds = el.dataset;
    if (ds.ligar) { const [t, id] = ds.ligar.split(':'); const x = (t === 'ag' ? AGENDAS : CAMADAS).find(x => x.id === id); x.ligada = el.checked; render(); return; }
    if (el.matches('[data-acao="criar"]')) { e.stopImmediatePropagation(); e.preventDefault(); return abrirItem(null, ''); }
    e.preventDefault();
    if (ds.ir) ir(ds.ir);
    if (ds.visao) { E.visao = ds.visao; E.forcarSemana = ds.visao === 'semana'; render(); }
    if (ds.passo) { const n = +ds.passo; E.foco = n === 0 ? 0 : E.foco + n * (E.visao === 'dia' ? 1 : E.visao === 'semana' ? 7 : 30); render(); }
    if (ds.irDia) { E.foco = +ds.irDia; E.visao = 'dia'; ir('agenda'); }
    if (ds.abrir === 'agendas') painelAgendas();
    if (ds.gaveta) { E.gaveta = !E.gaveta; render(); }
    if (ds.verTarefas) { E.tarefas = ds.verTarefas; render(); }
    if (ds.item) abrirItem(ITENS.find(i => i.id === +ds.item));
    if (ds.check) { const it = ITENS.find(i => i.id === +ds.check); it.feito = !it.feito; render(); if (it.feito) aviso(`Concluída: ${it.titulo}${it.repete ? ' · próxima criada' : ''}`); }
    if (ds.tipo) { const dlg = document.querySelector('dialog.criar');
      if (dlg._novo) abrirItem(null, dlg.querySelector('[data-nl]').value, ds.tipo);
      else dlg.querySelectorAll('[data-tipo]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tipo === ds.tipo)); }
    if (ds.salvar != null) salvar();
    if (ds.excluir) { ITENS = ITENS.filter(i => i.id !== +ds.excluir); document.querySelector('dialog.criar').close(); render(); aviso('Excluído (também no Google, se estava lá)'); }
    if (ds.concluir) { const it = ITENS.find(i => i.id === +ds.concluir); it.feito = !it.feito; document.querySelector('dialog.criar').close(); render(); }
    if (ds.responder) { ITENS.find(i => i.id === +ds.id).resposta = ds.responder; el.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === el)); aviso(`Resposta enviada ao Google: ${ds.responder}`); }
  }, true);

  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('[data-nl-rapido]') && e.target.value.trim()) abrirItem(null, e.target.value);
    else if (e.key === 'Enter' && e.target.matches('[data-nl]')) salvar();
  });
  document.querySelector('dialog.criar').addEventListener('click', e => { if (e.target.tagName === 'DIALOG') e.target.close(); });
  document.querySelector('dialog.agendas').addEventListener('click', e => { if (e.target.tagName === 'DIALOG') e.target.close(); });
  matchMedia('(max-width: 700px)').addEventListener('change', render);
});
