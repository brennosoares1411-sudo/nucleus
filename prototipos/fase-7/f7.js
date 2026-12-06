// Fase 7 · dados fictícios e peças comuns. Carregar depois de ../fase-6/mundo.js e antes de ../comum.js.
// ponytail: protótipo descartável; capas aqui são geradas, no app vêm do TMDB, Open Library e Spotify.
const arte = (x, cls = 'p', extra = '') => `<span class="arte ${cls}" style="--h:${x.h}">${extra}<b>${x.t}</b>${x.sub ? `<small>${x.sub}</small>` : ''}</span>`;
const est = n => n ? `<span class="est" aria-label="${n} de 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>` : '<small style="color:var(--suave)">sem nota</small>';
const copiar = t => aviso(`Copiado: ${t}`);
const filtroBtns = (chave, lista, atual) => `<div class="filtros">${lista.map(([id, nome, n]) => `<button class="filtro" data-f="${chave}:${id}" aria-pressed="${atual === id}">${nome}${n != null ? ` <small>${n}</small>` : ''}</button>`).join('')}</div>`;
CLIQUES.push(t => { const f = t.closest('[data-f]'); if (f) { const [k, v] = f.dataset.f.split(':'); E[k] = v; render(); return true; } });
const buscaCampo = (ph = 'Buscar') => `<label class="busca-l">${ic('search')}<input placeholder="${ph}" aria-label="${ph}"></label>`;
const estados = (lista, atual) => `<div class="estados">${lista.map(e => `<button aria-pressed="${e === atual}">${e}</button>`).join('')}</div>`;

// ---- Filmes e séries
const FILMES = [
  { id: 1, t: 'Os Faroleiros', ano: 2025, tipo: 'Série', h: 205, estado: 'vendo', ep: [3, 5, 8], stream: 'Max', nota: 0, novo: 'Ep. 6 sai quinta, 10 dez', ind: 'Marina' },
  { id: 2, t: 'Rota 66 Norte', ano: 2024, tipo: 'Série', h: 25, estado: 'vendo', ep: [1, 9, 10], stream: 'Prime Video', nota: 0 },
  { id: 3, t: 'A Última Maré', ano: 2023, tipo: 'Filme', h: 190, estado: 'vi', nota: 5, stream: 'Netflix', quando: 'nov 2026', com: 'Bom demais; o final fecha tudo.', ind: 'Rafael' },
  { id: 4, t: 'Cinza e Ouro', ano: 2022, tipo: 'Filme', h: 45, estado: 'vi', nota: 4, stream: 'Prime Video', quando: 'out 2026' },
  { id: 5, t: 'Casa de Vidro', ano: 2021, tipo: 'Filme', h: 300, estado: 'vi', nota: 3, stream: 'Stremio', quando: 'set 2026' },
  { id: 6, t: 'O Jardim Elétrico', ano: 2024, tipo: 'Filme', h: 150, estado: 'quero', stream: 'Max', ind: 'Dona Célia' },
  { id: 7, t: 'Quarto 12', ano: 2025, tipo: 'Série', h: 350, estado: 'quero', stream: 'Netflix' },
  { id: 8, t: 'Vento Sul', ano: 2020, tipo: 'Filme', h: 90, estado: 'quero', stream: 'Alugar' },
  { id: 9, t: 'Pequenas Ruínas', ano: 2019, tipo: 'Filme', h: 270, estado: 'vi', nota: 5, stream: 'Mubi', quando: 'ago 2026', com: 'Rever com a Marina.' },
  { id: 10, t: 'Meia-Noite em Santos', ano: 2018, tipo: 'Filme', h: 10, estado: 'vi', nota: 4, stream: 'Prime Video', quando: 'jul 2026' },
  { id: 11, t: 'Sal e Ferrugem', ano: 2023, tipo: 'Série', h: 120, estado: 'aband', ep: [2, 3, 10], stream: 'Netflix', nota: 2, com: 'Arrastado; parei no ep. 3.' },
  { id: 12, t: 'Lume', ano: 2026, tipo: 'Filme', h: 330, estado: 'quero', stream: 'Cinema' },
  { id: 13, t: 'Dois Verões', ano: 2017, tipo: 'Filme', h: 60, estado: 'vi', nota: 4, stream: 'Letterboxd', quando: '2025' },
  { id: 14, t: 'A Cartógrafa', ano: 2022, tipo: 'Filme', h: 215, estado: 'vi', nota: 3, stream: 'Letterboxd', quando: '2025' },
];
const ESTF = { vendo: 'Vendo', quero: 'Quero ver', vi: 'Vi', aband: 'Abandonei' };
const filme = id => FILMES.find(f => f.id === +id);
const posterF = (f, extra = '') => arte({ ...f, sub: `${f.ano} · ${f.tipo}` }, 'p', extra);
function abrirFilme(id) {
  const f = filme(id);
  const eps = f.ep ? `<div class="rotulo-d">Episódios · temporada ${f.ep[0]}</div><div class="ep-grade">${Array.from({ length: f.ep[2] }, (_, i) => `<span class="${i + 1 < f.ep[1] ? 'v' : i + 1 === f.ep[1] && f.estado === 'vendo' ? 'n' : i + 1 <= f.ep[1] ? 'v' : ''}">${i + 1}</span>`).join('')}</div>` : '';
  abrir(f.t, `<div class="det">${posterF(f)}<div><h3>${f.t}</h3><p>${f.ano} · ${f.tipo}${f.ind ? ` · indicado por ${f.ind}` : ''}</p>
    <div class="rotulo-d">Estado</div>${estados(Object.values(ESTF), ESTF[f.estado])}
    <div class="rotulo-d">Nota</div>${est(f.nota)}${f.com ? `<p>“${f.com}”</p>` : ''}${f.novo ? `<p><b style="color:var(--tinta)">${f.novo}</b> · aviso no iPhone às 9h</p>` : ''}
    </div></div>${eps}
    <div class="rotulo-d">Onde assistir (Brasil)</div><div class="chips"><span class="chip">${f.stream}</span><span class="chip">Prime Video</span></div>
    <div class="rotulo-d">Elenco</div><p style="color:var(--suave)">Helena Duarte, Caio Brandão, Ivone Reis…</p>
    <p class="credito">Dados do TMDB. Onde assistir: JustWatch. Este produto usa a API do TMDB, mas não é endossado nem certificado por ele.</p>`);
}
function novoFilme() {
  abrir('Adicionar filme ou série', `${buscaCampo('Buscar no TMDB')}
    <div class="bloco">${[['Dois Verões', 2017, 60, 'Filme'], ['Verões de Lá', 2011, 200, 'Série'], ['Dois Verões em Roma', 2009, 20, 'Filme']].map(([t, a, h, k]) => `<button class="resultado" data-aviso="Protótipo: aqui entraria na lista">${arte({ t: '', h }, 'p')}<span><b>${t}</b><small style="display:block;color:var(--suave)">${a} · ${k}</small></span>${ic('plus')}</button>`).join('')}</div>
    <div class="acoes"><button class="botao secundario" data-f2="letterboxd">${ic('upload')} Importar do Letterboxd (CSV)</button></div>`);
}
function importarLetterboxd() {
  abrir('Importar do Letterboxd', `<p style="color:var(--suave)">Escolha o .zip da exportação (ou os CSVs soltos). O Nucleus lê <b>watched</b>, <b>ratings</b>, <b>diary</b>, <b>reviews</b> e <b>watchlist</b>, casa cada filme com o TMDB por nome e ano, e mostra antes de salvar.</p>
    <div class="bloco"><div class="rot">Prévia · 6 de 214 filmes<small>3 sem par exato</small></div>${[['Dois Verões', 2017, 'vi · 4★', 1], ['A Cartógrafa', 2022, 'vi · 3★', 1], ['Lume', 2026, 'quero ver', 1], ['Vento Sul', 2020, 'quero ver', 1], ['Noite de Aço', 2008, 'vi · 5★ · par duvidoso', 0], ['Os Irmãos Pinto (curta)', 2015, 'sem par no TMDB', 0]].map(([t, a, s, ok]) => `<div class="linha-l"><span>${ic(ok ? 'circle-check' : 'circle-alert')}</span><span><b>${t}</b><small>${a} · ${s}</small></span><span class="chip">${ok ? 'Importar' : 'Revisar'}</span></div>`).join('')}</div>
    <div class="acoes"><button class="botao" data-aviso="Protótipo: importaria os 208 certos">Importar 208</button></div>`);
}
CLIQUES.push(t => { const x = t.closest('[data-filme]'); if (x) { abrirFilme(x.dataset.filme); return true; } const g = t.closest('[data-f2]'); if (g) { importarLetterboxd(); return true; } });

// ---- Música
const ALBUNS = [
  { id: 1, t: 'Maré Cheia', a: 'Lia Campos', ano: 2024, h: 200, estado: 'ouvindo', nota: 0, srv: 'Spotify' },
  { id: 2, t: 'Quintal', a: 'Os Vizinhos', ano: 2023, h: 40, estado: 'ouvi', nota: 5, srv: 'Spotify' },
  { id: 3, t: 'Neon Sul', a: 'Dani Ferraz', ano: 2025, h: 310, estado: 'ouvir', nota: 0, srv: 'Spotify', ind: 'Rafael' },
  { id: 4, t: 'Sala 7', a: 'Trio Cobre', ano: 2019, h: 20, estado: 'ouvi', nota: 4, srv: 'YouTube Music' },
  { id: 5, t: 'Fundo do Rio', a: 'Ana Beirão', ano: 2022, h: 160, estado: 'ouvi', nota: 4, srv: 'Spotify' },
  { id: 6, t: 'Cartas de Março', a: 'Marcos Leal', ano: 2021, h: 95, estado: 'ouvir', nota: 0, srv: 'Spotify', ind: 'Marina' },
  { id: 7, t: 'Ruído Branco', a: 'Pólen', ano: 2025, h: 260, estado: 'ouvir', nota: 0, srv: 'Spotify' },
  { id: 8, t: 'Lado B do Verão', a: 'Bia Nogueira', ano: 2020, h: 340, estado: 'ouvi', nota: 3, srv: 'Spotify' },
  { id: 9, t: 'Aço e Seda', a: 'Orquestra do Mangue', ano: 2018, h: 70, estado: 'ouvi', nota: 5, srv: 'Spotify' },
  { id: 10, t: 'Madrugada Azul', a: 'Lia Campos', ano: 2021, h: 215, estado: 'ouvi', nota: 4, srv: 'Spotify' },
  { id: 11, t: 'Terra Batida', a: 'Cabra Preta', ano: 2023, h: 15, estado: 'ouvir', nota: 0, srv: 'YouTube Music' },
  { id: 12, t: 'Três Vezes Sol', a: 'Dani Ferraz', ano: 2017, h: 50, estado: 'ouvi', nota: 4, srv: 'Spotify' },
];
const FAIXAS = [{ t: 'Beira de Estrada', a: 'Os Vizinhos', h: 40, srv: 'Spotify' }, { t: 'Domingo', a: 'Lia Campos', h: 200, srv: 'Spotify' }, { t: 'Nó na Garganta', a: 'Ana Beirão', h: 160, srv: 'Spotify' }, { t: 'Vem Dançar', a: 'Dani Ferraz', h: 310, srv: 'YouTube Music' }];
const ESTM = { ouvir: 'Para ouvir', ouvindo: 'Ouvindo', ouvi: 'Ouvi' };
const album = id => ALBUNS.find(a => a.id === +id);
const capaA = (a, cls = 'q') => arte({ t: a.t, sub: a.a, h: a.h }, cls);
function abrirAlbum(id) {
  const a = album(id);
  abrir(a.t, `<div class="det">${capaA(a)}<div><h3>${a.t}</h3><p>${a.a} · ${a.ano}${a.ind ? ` · indicado por ${a.ind}` : ''}</p>
    <div class="rotulo-d">Estado</div>${estados(Object.values(ESTM), ESTM[a.estado])}<div class="rotulo-d">Nota</div>${est(a.nota)}
    <div class="acoes"><button class="botao" data-aviso="Abriria no ${a.srv}">${ic('external-link')} Abrir no ${a.srv}</button></div></div></div>`);
}
function novoAlbum() {
  abrir('Adicionar álbum ou música', `${buscaCampo('Buscar no Spotify')}<div class="bloco">${ALBUNS.slice(0, 3).map(a => `<button class="resultado" data-aviso="Protótipo: entraria em Para ouvir">${capaA(a, 'q')}<span><b>${a.t}</b><small style="display:block;color:var(--suave)">${a.a} · ${a.ano}</small></span>${ic('plus')}</button>`).join('')}</div>
    <p class="credito">Busca sem login. Biblioteca do Spotify só se a conexão da conta for liberada (ver o relatório).</p>`);
}
CLIQUES.push(t => { const x = t.closest('[data-album]'); if (x) { abrirAlbum(x.dataset.album); return true; } });

// ---- Livros
const LIVROS = [
  { id: 1, t: 'O Peso do Vento', a: 'Clara Sampaio', h: 210, estado: 'lendo', pag: 142, tot: 288, fmt: 'Físico', nota: 0 },
  { id: 2, t: 'Cidade Submersa', a: 'Rui Matos', h: 30, estado: 'lendo', pag: 61, tot: 410, fmt: 'Digital', nota: 0 },
  { id: 3, t: 'Casa de Cinzas', a: 'Helena Prado', h: 350, estado: 'lido', tot: 336, fmt: 'Físico', nota: 5, ind: 'Dona Célia' },
  { id: 4, t: 'Quatro Estações', a: 'M. Tavares', h: 130, estado: 'lido', tot: 190, fmt: 'Digital', nota: 4 },
  { id: 5, t: 'A Lógica do Acaso', a: 'Pedro Vilela', h: 260, estado: 'lido', tot: 264, fmt: 'Físico', nota: 3 },
  { id: 6, t: 'Mapas Sem Nome', a: 'Íris Lacerda', h: 90, estado: 'quero', tot: 352, fmt: 'Digital', ind: 'Marina' },
  { id: 7, t: 'O Último Farol', a: 'Tomás Reis', h: 190, estado: 'quero', tot: 240, fmt: 'Físico' },
  { id: 8, t: 'Poeira de Estrelas', a: 'Alice Moura', h: 300, estado: 'quero', tot: 300, fmt: 'Digital' },
  { id: 9, t: 'Entre Rios', a: 'João Faria', h: 150, estado: 'aband', pag: 80, tot: 520, fmt: 'Físico', nota: 2 },
  { id: 10, t: 'Pequeno Tratado', a: 'Lúcia Neves', h: 50, estado: 'lido', tot: 128, fmt: 'Físico', nota: 4 },
];
const CITACOES = [{ l: 3, p: 112, q: 'A casa guarda o que a gente prefere esquecer.' }, { l: 10, p: 47, q: 'Pensar é uma forma lenta de caminhar.' }, { l: 1, p: 98, q: 'O vento não pesa; pesa quem espera por ele.' }];
const ESTL = { lendo: 'Lendo', quero: 'Quero ler', lido: 'Lido', aband: 'Abandonei' };
const livro = id => LIVROS.find(l => l.id === +id);
const capaL = l => arte({ t: l.t, sub: l.a, h: l.h }, 'l');
const prog = l => l.pag ? Math.round(l.pag / l.tot * 100) : 0;
function abrirLivro(id) {
  const l = livro(id);
  abrir(l.t, `<div class="det">${capaL(l)}<div><h3>${l.t}</h3><p>${l.a} · ${l.tot} páginas · ${l.fmt}${l.ind ? ` · indicado por ${l.ind}` : ''}</p>
    <div class="rotulo-d">Estado</div>${estados(Object.values(ESTL), ESTL[l.estado])}
    ${l.pag ? `<div class="rotulo-d">Página atual</div><b style="font-size:22px">${l.pag}</b> de ${l.tot} · ${prog(l)}%<div class="barra-p"><i style="width:${prog(l)}%"></i></div>` : ''}
    <div class="rotulo-d">Nota</div>${est(l.nota)}</div></div>
    <div class="rotulo-d">Citações</div>${CITACOES.filter(c => c.l === l.id).map(c => `<div class="bloco"><i>“${c.q}”</i><small style="display:block;color:var(--suave);margin-top:4px">p. ${c.p} · foto guardada</small></div>`).join('') || '<div class="livre">Nenhuma citação. Fotografe uma página para guardar.</div>'}
    <div class="acoes"><button class="botao secundario" data-aviso="Abriria a câmera">${ic('camera')} Citação com foto</button></div>`);
}
function novoLivro() {
  abrir('Adicionar livro', `${buscaCampo('Título ou ISBN')}<div class="bloco">${LIVROS.slice(5, 8).map(l => `<button class="resultado" data-aviso="Protótipo: entraria em Quero ler">${arte({ t: '', h: l.h }, 'l')}<span><b>${l.t}</b><small style="display:block;color:var(--suave)">${l.a} · ${l.tot} págs.</small></span>${ic('plus')}</button>`).join('')}</div>
    <p class="credito">Dados da Open Library e do Google Books (capa e páginas).</p>`);
}
CLIQUES.push(t => { const x = t.closest('[data-livro]'); if (x) { abrirLivro(x.dataset.livro); return true; } });
