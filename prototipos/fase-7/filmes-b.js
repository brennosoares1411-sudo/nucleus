// Filmes e séries · B · Grade comum com abas por estado
window.PAGINA = { titulo: 'Filmes e séries', novo: '+ Filme ou série', criar: novoFilme,
  abas: [['vendo', `Vendo`], ['quero', 'Quero ver'], ['vi', 'Vi'], ['aband', 'Abandonei']] };
const n = e => FILMES.filter(f => f.estado === e).length;
const card = f => `<button class="cartaz" data-filme="${f.id}">${posterF(f, f.novo ? '<em class="selo-e novo">Episódio novo</em>' : '')}<span>${f.t}</span><small>${f.ep ? `T${f.ep[0]} · ep. ${f.ep[1]}/${f.ep[2]}` : f.quando || f.stream}</small>${f.nota ? est(f.nota) : ''}</button>`;
const tela = e => () => `<div class="barra-l">${filtroBtns('tipo', [['todos', 'Tudo'], ['Filme', 'Filmes'], ['Série', 'Séries']], E.tipo || 'todos')}${buscaCampo('Buscar na lista')}</div>
  <div class="grade-b">${FILMES.filter(f => f.estado === e && (!E.tipo || E.tipo === 'todos' || f.tipo === E.tipo)).map(card).join('') || '<div class="livre">Nada aqui.</div>'}</div>
  ${e === 'vi' ? `<div class="acoes"><button class="botao secundario" data-f2>${ic('upload')} Importar do Letterboxd</button></div>` : ''}`;
['vendo', 'quero', 'vi', 'aband'].forEach(e => TELAS[e] = tela(e));
