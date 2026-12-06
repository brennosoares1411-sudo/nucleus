// Filmes e séries · A · Parede de pôsteres de cinema
window.PAGINA = { titulo: 'Filmes e séries', novo: '+ Filme ou série', criar: novoFilme,
  abas: [['cartaz', 'Em cartaz'], ['quero', 'Quero ver'], ['parede', 'Parede'], ['aband', 'Abandonei']] };
const lista = e => FILMES.filter(f => f.estado === e);
const moldura = (f, extra = '') => `<button class="cartaz moldura" data-filme="${f.id}">${posterF(f, extra)}<span>${f.t}</span></button>`;
const lampadas = `<div class="lampadas">${'<i></i>'.repeat(30)}</div>`;
const parede = (titulo, sub, itens) => `<div class="lobby">${lampadas}<div class="lobby-t"><h2 class="titulo">${titulo}</h2><span>${sub}</span></div><div class="grade-p">${itens}</div></div>`;
TELAS.cartaz = () => parede('Em cartaz', `${lista('vendo').length} séries em andamento`, lista('vendo').map(f => `<button class="cartaz moldura grande" data-filme="${f.id}">${posterF(f, f.novo ? '<em class="selo-e novo">Episódio novo</em>' : '')}<span>${f.t}</span><small>Temporada ${f.ep[0]} · ep. ${f.ep[1]} de ${f.ep[2]}</small><div class="barra-p" style="background:#ffffff30"><i style="width:${f.ep[1] / f.ep[2] * 100}%;background:var(--mundo)"></i></div></button>`).join(''))
  + `<div class="bloco" style="margin-top:14px"><div class="rot">Avisos<small>às 9h</small></div><div class="linha-l"><span>${ic('bell')}</span><span><b>Os Faroleiros · ep. 6</b><small>Sai quinta, 10 dez, na Max</small></span><span class="chip">amanhã</span></div></div>`;
TELAS.quero = () => parede('Próximas sessões', `${lista('quero').length} na fila`, lista('quero').map(f => moldura(f, `<em class="selo-e">${f.stream}</em>`)).join(''));
TELAS.parede = () => parede('Parede', `${lista('vi').length} vistos · melhores primeiro`, [...lista('vi')].sort((a, b) => b.nota - a.nota).map(f => `<button class="cartaz moldura" data-filme="${f.id}">${posterF(f)}<span>${f.t}</span>${est(f.nota)}</button>`).join('')) + `<div class="acoes"><button class="botao secundario" data-f2>${ic('upload')} Importar do Letterboxd</button></div>`;
TELAS.aband = () => parede('Abandonei', 'sem culpa', lista('aband').map(f => moldura(f)).join(''));
