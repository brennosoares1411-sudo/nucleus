// Lugares: mapa ilustrado com selos, lugar, sorteio e passaporte.
// ponytail: o mapa aqui é desenhado; no app é o OpenStreetMap com as cores achatadas e os mesmos selos por cima.
const L = (id, nome, tipo, bairro, preco, x, y, visitas, o = {}) => ({ id, nome, tipo, bairro, preco, x, y, visitas, ...o });
const V = (data, com, comeu, nota) => ({ data, com, comeu, nota });
const TIPO = { Restaurante: ['utensils', '#ff6d4d'], Bar: ['wine', '#d38bff'], 'Café': ['coffee', '#ffb51f'], Passeio: ['landmark', '#5b8cff'], Parque: ['trees', '#34d27f'] };
const LUGARES = [
  L(1, 'Bar Esquina', 'Bar', 'Pinheiros', 2, 22, 40, [V(d(11, 28), 'Marina', 'bolinho e chope', 5), V(d(8, 2), 'Rafael', 'torresmo', 4)]),
  L(2, 'Café Aurora', 'Café', 'Vila Mariana', 1, 53, 68, [V(d(10, 3), 'Marina', 'pão na chapa', 4)]),
  L(3, 'Cantina da Nona', 'Restaurante', 'Mooca', 2, 76, 46, [V(d(12, 6), 'Pai e Mãe', 'lasanha', 5)]),
  L(4, 'Parque da Aclimação', 'Parque', 'Aclimação', 0, 64, 57, [V(d(11, 15), 'ninguém', '', 4)]),
  L(5, 'Museu do Ipiranga', 'Passeio', 'Ipiranga', 1, 73, 74, []),
  L(6, 'Izakaya Mori', 'Restaurante', 'Liberdade', 3, 50, 41, [], { indicou: 'Júlia' }),
  L(7, 'Mirante 9', 'Bar', 'Centro', 3, 42, 25, [], { indicou: 'Thiago' }),
  L(8, 'Padaria Real', 'Café', 'Vila Prudente', 1, 89, 66, []),
];
const foi = l => l.visitas.length > 0;
const preco = n => n ? '$'.repeat(n) : 'grátis';
const estrela = n => '★'.repeat(n) + '☆'.repeat(5 - n);
const selo = l => TIPO[l.tipo];
const linhaL = l => `<button class="linha-l" data-lugar="${l.id}"><span class="selo-m ${foi(l) ? '' : 'quero'}" style="--c:${selo(l)[1]}">${ic(selo(l)[0])}</span><span><b>${l.nome}</b><small>${l.bairro} · ${l.tipo} · ${preco(l.preco)}</small></span><small>${foi(l) ? ha(l.visitas[0].data) : 'quero ir'}</small></button>`;
const filtrados = () => LUGARES.filter(l => (!E.est || (E.est === 'foi') === foi(l)) && (!E.tipo || l.tipo === E.tipo));
const chipF = (k, v, nome) => `<button class="filtro" data-f="${k}" data-v="${v}" aria-pressed="${(E[k] || '') === v}">${nome}</button>`;
const BAIRROS = [['Pinheiros', 16, 49], ['Centro', 36, 18], ['Liberdade', 43, 51], ['Mooca', 80, 37], ['Ipiranga', 66, 83], ['Vila Mariana', 43, 77], ['Vila Prudente', 85, 75]];

TELAS.mapa = () => `<div class="filtros">${chipF('est', '', 'Todos')}${chipF('est', 'foi', 'Já fui')}${chipF('est', 'quero', 'Quero ir')}<span style="width:12px"></span>${Object.keys(TIPO).map(t => chipF('tipo', E.tipo === t ? '' : t, t)).join('')}</div>
  <div class="duas mapa-d"><div class="mapa"><svg viewBox="0 0 100 90" preserveAspectRatio="none" class="chao"><path class="agua" d="M-2 14Q20 8 34 18T64 14T102 6"/><path class="verde" d="M58 52l11 2-5 9-8-3zM6 54l14-6 8 14-16 8zM82 18l14 2-4 14-12-4z"/><path class="rua" d="M0 34 40 38 68 32 100 40M34 0 44 40 40 90M0 74 52 60 100 80M70 0 64 36 78 90M0 20 30 52 62 90"/></svg>
    ${BAIRROS.map(([n, x, y]) => `<span class="bairro" style="left:${x}%;top:${y}%">${n}</span>`).join('')}
    ${filtrados().map(l => `<button class="selo ${foi(l) ? '' : 'quero'}" data-lugar="${l.id}" style="left:${l.x}%;top:${l.y}%;--c:${selo(l)[1]};--r:${(l.id * 37) % 17 - 8}deg" title="${l.nome}">${ic(selo(l)[0])}<small>${foi(l) ? dm(l.visitas[0].data) : 'quero'}</small></button>`).join('')}
    <span class="legenda">Selo cheio: já fui. Tracejado: quero ir.</span></div>
  <div class="pilha"><div class="bloco"><div class="rot">${filtrados().length} lugares<small>${LUGARES.filter(foi).length} carimbados</small></div>${filtrados().map(linhaL).join('')}</div></div></div>`;

const candidatos = () => LUGARES.filter(l => (!E.stipo || l.tipo === E.stipo) && (!E.spreco || l.preco <= +E.spreco) && (!E.snovo || (E.snovo === 'novo') !== foi(l)));
TELAS.sorteio = () => {
  const s = E.saiu && LUGARES.find(l => l.id === E.saiu);
  return `<div class="bloco sorteio"><div class="filtros">${chipF('stipo', '', 'Qualquer tipo')}${Object.keys(TIPO).map(t => chipF('stipo', t, t)).join('')}</div><div class="filtros">${chipF('spreco', '', 'Qualquer preço')}${chipF('spreco', '1', 'até $')}${chipF('spreco', '2', 'até $$')}<span style="width:12px"></span>${chipF('snovo', '', 'Tanto faz')}${chipF('snovo', 'novo', 'Nunca fui')}${chipF('snovo', 'volta', 'Voltar')}</div>
  <div class="saiu">${s ? `<button class="carimbo-g bate" data-lugar="${s.id}" style="--c:${selo(s)[1]}">${ic(selo(s)[0])}<b>${s.nome}</b><small>${s.bairro} · ${preco(s.preco)}</small></button>` : '<span class="suave">Onde vamos hoje?</span>'}</div>
  <button class="botao" data-sortear ${candidatos().length ? '' : 'disabled'}>${ic('dices')}${s ? 'Sortear outro' : 'Sortear'}</button><small class="suave">${candidatos().length} lugares nesse filtro</small></div>`;
};

const MESES_L = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
TELAS.passaporte = () => {
  const v = LUGARES.flatMap(l => l.visitas.map(x => ({ ...x, l }))).sort((a, b) => b.data - a.data);
  return `<div class="placar-m"><div><b>${LUGARES.filter(foi).length}</b><span>lugares carimbados</span></div><div><b>${v.length}</b><span>visitas em 2026</span></div><div><b>${new Set(LUGARES.filter(foi).map(l => l.bairro)).size}</b><span>bairros</span></div></div>
  <div class="passaporte">${[...new Set(v.map(x => x.data.getMonth()))].map(m => `<section class="pagina"><h2 class="titulo">${MESES_L[m]}</h2><div class="selos">${v.filter(x => x.data.getMonth() === m).map(x => `<button class="carimbo" data-lugar="${x.l.id}" style="--c:${selo(x.l)[1]};--r:${(x.data.getDate() * 13) % 15 - 7}deg">${ic(selo(x.l)[0])}<b>${x.l.nome}</b><small>${dm(x.data)} · ${x.com}</small></button>`).join('')}</div></section>`).join('')}</div>`;
};

function ficha(l) {
  abrir(l.tipo, `<b class="nome-g">${l.nome}</b><div class="chips"><span class="chip">${l.bairro}</span><span class="chip">${preco(l.preco)}</span>${l.indicou ? `<span class="chip">${ic('user')}indicado por ${l.indicou}</span>` : ''}</div>
    <div class="acoes"><button class="botao" data-aviso="Data, com quem, o que comeu, nota e foto">${ic('stamp')}Fui aqui</button><button class="botao secundario" data-aviso="Abre o endereço no Google Maps">${ic('navigation')}Google Maps</button></div>
    <div class="bloco"><div class="rot">Visitas</div>${l.visitas.map(v => `<div class="linha-l"><span class="data-q">${v.data.getDate()}<small>${MESES[v.data.getMonth()]}</small></span><span><b>com ${v.com}</b><small>${v.comeu || 'sem comida anotada'}</small></span><span>${estrela(v.nota)}</span></div>`).join('') || '<div class="livre">Ainda não foi. Marque "Fui aqui" para ganhar o selo.</div>'}</div>`);
}
CLIQUES.push(t => {
  const f = t.closest('[data-f]'); if (f) { E[f.dataset.f] = f.dataset.v; E.saiu = null; render(); return true; }
  if (t.closest('[data-sortear]')) { const c = candidatos().filter(l => l.id !== E.saiu), l = c.length ? c : candidatos(); E.saiu = l[Math.floor(Math.random() * l.length)].id; render(); return true; }
  const l = t.closest('[data-lugar]'); if (l) { ficha(LUGARES.find(x => x.id === +l.dataset.lugar)); return true; }
});
window.PAGINA = { titulo: 'Lugares', novo: '+ Lugar', abas: [['mapa', 'Mapa'], ['sorteio', 'Sorteio'], ['passaporte', 'Passaporte']],
  criar: () => abrir('Lugar', `<label class="campo-t">Nome ou link<input autofocus placeholder="Nome do lugar, ou cole um link do Maps"></label><div class="acoes"><button class="botao secundario" data-aviso="Procura o endereço (só quando você toca)">${ic('search')}Procurar endereço</button><button class="botao secundario" data-aviso="Você toca no mapa e solta o selo">${ic('map-pin')}Marcar no mapa</button></div><div class="acoes"><button class="botao" data-aviso="Entra como quero ir">Quero ir</button><button class="botao secundario" data-aviso="Abre o registro da visita">Já fui</button><button class="botao secundario" data-aviso="Importa os salvos do Google Maps; você escolhe quais">Importar do Maps</button></div>`) };
