// Música · A · Prateleira de capas com toca-discos
window.PAGINA = { titulo: 'Música', novo: '+ Álbum ou música', criar: novoAlbum, abas: [['prateleira', 'Prateleira'], ['faixas', 'Músicas avulsas']] };
E.sel = 1;
const deck = a => `<div class="deck bloco"><div class="prato"><div class="disco ${a.estado === 'ouvindo' ? 'gira' : ''}"><span class="rotulo-disco" style="--h:${a.h}"></span></div><i class="braco"></i></div>
  <div class="deck-t"><small>${ESTM[a.estado]}</small><h2 class="titulo">${a.t}</h2><p>${a.a} · ${a.ano}</p>${est(a.nota)}
  <div class="acoes"><button class="botao" data-aviso="Abriria no ${a.srv}">${ic('external-link')} Abrir no ${a.srv}</button><button class="botao secundario" data-album="${a.id}">Nota e estado</button></div></div></div>`;
const fila = (nome, itens) => itens.length ? `<section class="fila"><div class="rot">${nome}<small>${itens.length}</small></div><div class="capas">${itens.map(a => `<button class="capa-b ${a.id === E.sel ? 'sel' : ''}" data-poe="${a.id}" title="${a.t}">${capaA(a)}</button>`).join('')}</div><div class="tabua"></div></section>` : '';
TELAS.prateleira = () => deck(album(E.sel)) + ['ouvindo', 'ouvir', 'ouvi'].map(e => fila(ESTM[e], ALBUNS.filter(a => a.estado === e))).join('');
TELAS.faixas = () => `<div class="bloco">${FAIXAS.map(f => `<div class="linha-l"><span class="mini-d" style="--h:${f.h}">${ic('music')}</span><span><b>${f.t}</b><small>${f.a}</small></span><button class="chip" data-aviso="Abriria no ${f.srv}">${f.srv} ${ic('external-link')}</button></div>`).join('')}</div>`;
CLIQUES.push(t => { const x = t.closest('[data-poe]'); if (x) { E.sel = +x.dataset.poe; render(); scrollTo({ top: 0, behavior: 'smooth' }); return true; } });
