// Música · B · Grade comum de álbuns
window.PAGINA = { titulo: 'Música', novo: '+ Álbum ou música', criar: novoAlbum, abas: [['ouvir', 'Para ouvir'], ['ouvindo', 'Ouvindo'], ['ouvi', 'Ouvi'], ['faixas', 'Músicas']] };
const g = e => () => `<div class="barra-l">${buscaCampo('Buscar álbum ou artista')}</div><div class="grade-b">${ALBUNS.filter(a => a.estado === e).map(a => `<button class="cartaz" data-album="${a.id}">${capaA(a)}<span>${a.t}</span><small>${a.a}${a.ind ? ` · de ${a.ind}` : ''}</small>${a.nota ? est(a.nota) : ''}</button>`).join('')}</div>`;
['ouvir', 'ouvindo', 'ouvi'].forEach(e => TELAS[e] = g(e));
TELAS.faixas = () => `<div class="bloco">${FAIXAS.map(f => `<div class="linha-l"><span>${ic('music')}</span><span><b>${f.t}</b><small>${f.a}</small></span><button class="chip" data-aviso="Abriria no ${f.srv}">${f.srv} ${ic('external-link')}</button></div>`).join('')}</div>`;
