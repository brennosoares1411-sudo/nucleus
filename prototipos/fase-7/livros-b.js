// Livros · B · Grade comum de capas
window.PAGINA = { titulo: 'Livros', novo: '+ Livro', criar: novoLivro, abas: [['lendo', 'Lendo'], ['quero', 'Quero ler'], ['lido', 'Lido'], ['aband', 'Abandonei'], ['citacoes', 'Citações']] };
const g = e => () => `<div class="barra-l">${buscaCampo('Buscar título ou autor')}</div><div class="grade-b">${LIVROS.filter(l => l.estado === e).map(l => `<button class="cartaz" data-livro="${l.id}">${capaL(l)}<span>${l.t}</span><small>${l.a}${l.pag ? ` · pág. ${l.pag}/${l.tot}` : ''}</small>${l.nota ? est(l.nota) : ''}</button>`).join('')}</div>`;
['lendo', 'quero', 'lido', 'aband'].forEach(e => TELAS[e] = g(e));
TELAS.citacoes = () => `<div class="bloco">${CITACOES.map(c => `<div class="linha-l"><span>${ic('quote')}</span><span><i>“${c.q}”</i><small>${livro(c.l).t} · p. ${c.p}</small></span><span class="chip">${ic('image')} foto</span></div>`).join('')}</div>`;
