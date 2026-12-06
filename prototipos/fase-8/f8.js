// Fase 8 · dados fictícios (quarta, 9 de dezembro de 2026, 14h20) e peças do Início. Carregar ANTES de ../comum.js.
// ponytail: protótipo descartável; no app os dados vêm das mesmas consultas do Início atual.
const AGORA8 = 14 + 20 / 60;
const h8 = h => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
const ic = n => `<i data-lucide="${n}"></i>`;
const DIA8 = [
  { i: 7, f: 8, t: 'Treino de pernas', d: 'Academia do bairro', a: 'eu', ic: 'dumbbell', k: 'Treino' },
  { i: 8, f: 8.5, t: 'Café da manhã', d: 'Iogurte e fruta', a: 'casa', ic: 'utensils', k: 'Refeição' },
  { i: 9, f: 9.5, t: 'Pagar a conta de luz', d: 'R$ 182,40 · vence hoje', a: 'dinheiro', ic: 'receipt', k: 'Vencimento' },
  { i: 12.5, f: 13.5, t: 'Almoço: risoto de cogumelos', d: 'Cardápio da semana', a: 'casa', ic: 'chef-hat', k: 'Refeição' },
  { i: 15, f: 15.75, t: 'Trocar o filtro da água', d: 'Cozinha · rotina', a: 'casa', ic: 'wrench', k: 'Casa' },
  { i: 16.5, f: 17, t: 'Ligar para a clínica', d: 'Remarcar a consulta', a: 'hoje', ic: 'circle-check', k: 'Tarefa' },
  { i: 19.5, f: 22, t: 'Jantar com a Marina', d: 'Bar Esquina, Pinheiros', a: 'mundo', ic: 'wine', k: 'Evento' },
];
const SEMHORA8 = ['Responder o e-mail do condomínio', 'Separar a roupa para lavar'];
const passou8 = x => x.f <= AGORA8;
const proximo8 = DIA8.find(x => x.i > AGORA8);
const falta8 = () => { const m = Math.round((proximo8.i - AGORA8) * 60); return m < 60 ? `em ${m} min` : `em ${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; };
const SAUDACAO8 = 'Boa tarde, Brenno.';
const DATA8 = 'quarta-feira, 9 de dezembro';

// Cartões por área. Cada um: nome da área, cor, destaque (número grande), legenda e linhas.
const AREAS8 = {
  dinheiro: { nome: 'Dinheiro', cor: 'dinheiro', href: 'Finanças', grande: 'R$ 118', peq: 'por dia', leg: 'R$ 2.124 livres até 05/01', linhas: [['wallet', 'Fatura Nubank', 'R$ 1.846 · 14/12'], ['receipt', 'Luz', 'R$ 182 · hoje'], ['utensils', 'VR Flash', 'R$ 214 de saldo']] },
  casa: { nome: 'Casa e comida', cor: 'casa', href: 'Casa', grande: '5', peq: 'pendências', leg: '2 rotinas atrasadas · 3 pendências', linhas: [['chef-hat', 'Hoje', 'almoço risoto · jantar fora'], ['alert-triangle', 'Vence no estoque', 'Espinafre hoje · Iogurte amanhã']] },
  look: { nome: 'Look e clima', cor: 'casa', href: 'Guarda-roupa', grande: '19°–27°', peq: '', leg: 'Chuva por volta das 18h', linhas: [['shirt', 'Sugestão', 'camisa de linho + bermuda + tênis branco']] },
  eu: { nome: 'Eu', cor: 'eu', href: 'Diário', grande: '1', peq: 'registro hoje', leg: 'há um ano: “Primeira corrida de 5 km.”', linhas: [['dumbbell', 'Último treino', 'hoje · pernas']] },
  cultura: { nome: 'Cultura', cor: 'cultura', href: 'Filmes e séries', grande: 'quinta', peq: 'episódio novo', leg: 'Os Faroleiros · ep. 6', linhas: [['book', 'Lendo', 'O Peso do Vento · 49%'], ['music', 'Ouvindo', 'Maré Cheia · Lia Campos']] },
  mundo: { nome: 'Pessoas e documentos', cor: 'mundo', href: 'Pessoas', grande: '14/12', peq: 'aniversário', leg: 'Rafael · mais 1 em 30 dias', linhas: [['id-card', 'CNH vence em', '21 dias · 30/12']] },
};
const linhasCard = a => a.linhas.map(([i, t, s]) => `<li>${ic(i)}<span><b>${t}</b><small>${s}</small></span></li>`).join('');
const cartao8 = (id, extra = '') => { const a = AREAS8[id]; return `<a href="#" data-aviso="${a.href} abriria aqui" class="ac ${extra}" style="--cor:var(--${a.cor})">
  <header><span class="ac-nome">${a.nome}</span><b class="titulo">${a.grande}${a.peq ? `<small>${a.peq}</small>` : ''}</b></header>
  <div class="ac-corpo"><p>${a.leg}</p><ul>${linhasCard(a)}</ul></div></a>`; };

const itemDia8 = (x, prox) => `<div class="dia-l ${passou8(x) ? 'passou' : ''} ${prox ? 'prox' : ''}" style="--cor:var(--${x.a})"><span class="hm titulo">${h8(x.i)}</span>
  <div class="faixa-d">${ic(x.ic)}<span><b>${x.t}</b><small>${x.d}</small></span>${prox ? `<em>${falta8()}</em>` : ''}</div></div>`;

const SHELL8 = (ativo, corpo) => `<div class="app"><aside class="lateral">
  <div class="topo-lateral"><span class="marca"><span class="rotulo">Nucleus</span><b>N</b></span><button class="btn-recolher" data-acao="recolher" aria-label="Recolher menu">${ic('panel-left-close')}</button></div>
  <button class="campo-busca" data-acao="busca">${ic('search')}<span>Buscar</span><kbd>Ctrl K</kbd></button><nav data-nav></nav></aside><main>${corpo}</main></div>
  <nav class="barra-inferior"><a href="#" class="${ativo === 'Início' ? 'ativo' : ''}" ${ativo === 'Início' ? '' : 'data-aviso="Início está em inicio-a/b/c"'}>${ic('house')}Início</a><a href="#" data-aviso="Agenda já existe">${ic('calendar')}Agenda</a><button class="mais" data-acao="criar" aria-label="Criar">${ic('plus')}</button><a href="#" class="${ativo === 'Finanças' ? 'ativo' : ''}" ${ativo === 'Finanças' ? '' : 'data-aviso="Finanças já existe"'}>${ic('wallet')}Finanças</a><button data-acao="tudo">${ic('layout-grid')}Tudo</button></nav>
  <dialog class="busca"><input placeholder="Buscar no Nucleus" aria-label="Buscar"><ul></ul></dialog><dialog class="criar"><p style="padding:20px">Criação rápida (igual à de hoje).</p></dialog>`;

function montar8(ativo, corpo) {
  document.addEventListener('DOMContentLoaded', () => document.body.insertAdjacentHTML('afterbegin', SHELL8(ativo, corpo())));
  addEventListener('load', () => {
    document.querySelectorAll('.lateral .item').forEach(a => { const meu = a.title === ativo; a.classList.toggle('ativo', meu); if (meu) { a.removeAttribute('data-breve'); a.querySelector('.breve')?.remove(); } });
    document.addEventListener('click', e => { const av = e.target.closest('[data-aviso]'); if (av) { e.preventDefault(); aviso(av.dataset.aviso); } });
    lucide.createIcons();
  });
}
