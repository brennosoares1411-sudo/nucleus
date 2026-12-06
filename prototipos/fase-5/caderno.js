// Protótipo descartável da fase 5. Dados fictícios; nada daqui vai para o app.
const HUMORES = [['Péssimo', 'var(--h1)'], ['Ruim', 'var(--h2)'], ['Normal', 'var(--h3)'], ['Bom', 'var(--h4)'], ['Ótimo', 'var(--h5)']];
const HOJE = 9; // quarta, 9/12/2026
const E = { secao: 'diario', aba: 'dia', dia: HOJE, humor: 4, linha: true, formato: 'hora', online: true, caderno: null, nota: false, artigo: null, menu: null, busca: '' };
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const REGISTROS = [
  { h: '07:40', t: 'Acordei antes do despertador. Corri no parque com o ar ainda frio e voltei com a cabeça limpa.' },
  { h: '13:05', t: 'Almocei o risoto que sobrou. A reunião da tarde foi remarcada, ganhei uma hora livre.' },
  { h: '22:48', t: 'Jantar com a Marina. Rimos da viagem que não deu certo e já marcamos outra.', fotos: [['Bar Esquina', 'linear-gradient(135deg,#6a3b2a,#e0a15c)', '-2.5deg'], ['a rua na volta', 'linear-gradient(160deg,#101a33,#5b4a8c 60%,#e58a5a)', '2deg']] },
];
const humorDo = (m, d) => (m === 11 && d > HOJE) || (d * 7 + m * 3) % 11 === 0 ? null : [3, 3, 2, 4, 3, 1, 2, 4, 3, 0, 3, 4, 2][(d * 5 + m * 7) % 13];

const cabecalho = () => {
  const d = E.secao === 'diario';
  const abas = d ? [['dia', 'Dia'], ['cal', 'Calendário'], ['retro', 'Retrospectiva']] : [['cadernos', 'Cadernos'], ['artigos', 'Artigos']];
  return `<header class="cab-fin"><h1 class="titulo pagina-titulo">${d ? 'Diário' : 'Notas'}<span>.</span></h1>
    <nav class="abas">${abas.map(([id, n]) => `<button aria-pressed="${E.aba === id}" data-aba="${id}">${n}</button>`).join('')}</nav>
    <div class="cab-acoes"><button class="sync${E.online ? '' : ' off'}" data-sync title="Toque para simular sem internet"><i data-lucide="${E.online ? 'cloud' : 'cloud-off'}"></i>${E.online ? 'Sincronizado' : '2 por enviar'}</button>
    <button class="btn-ic" data-acao="busca-d" aria-label="Buscar no texto"><i data-lucide="search"></i></button>
    <button class="btn-hoje" data-criar>${d ? 'Escrever' : E.aba === 'artigos' ? 'Novo artigo' : 'Nova nota'}</button></div></header>`;
};

const seletorHumor = () => `<div class="humor"><span>Humor (opcional)</span>${HUMORES.map(([n, c], i) => `<button class="h-b" style="--c:${c}" aria-pressed="${E.humor === i}" data-humor="${i}" aria-label="${n}" title="${n}"><em>${n}</em></button>`).join('')}</div>`;

// O que aconteceu no dia: [hora (vazia = sem hora), área, ícone, tipo, título, detalhe]
const FATOS = [
  ['', 'casa', 'shirt', 'Vesti', 'Camisa linho branca + chino bege', 'Sapato marrom'],
  ['09:00', 'hoje', 'circle-check', 'Fiz', 'Pagar a conta de luz', 'Tarefa'],
  ['10:00', 'hoje', 'calendar', 'Compromisso', 'Revisão do carro', 'Oficina da rua de cima'],
  ['12:30', 'casa', 'utensils', 'Comi', 'Risoto de cogumelos', 'Almoço'],
  ['15:00', 'casa', 'wrench', 'Fiz', 'Filtro da água trocado', 'Casa · Cozinha'],
  ['16:30', 'hoje', 'circle-check', 'Fiz', 'Ligar para a clínica', 'Tarefa'],
  ['19:30', 'hoje', 'calendar', 'Compromisso', 'Jantar com a Marina', 'Bar Esquina, Pinheiros'],
];
const linhaHora = () => '<ol class="tempo">' + FATOS.map(([h, c, i, , t, d]) => `<li style="--c:var(--${c})"><time>${h || 'dia'}</time><span class="marco"><i data-lucide="${i}"></i></span><div><b>${t}</b><small>${d}</small></div></li>`).join('') + '</ol>';
const linhaAssunto = () => [['Compromissos', 'Compromisso', 'hoje'], ['Fiz', 'Fiz', 'hoje'], ['Comi', 'Comi', 'casa'], ['Vesti', 'Vesti', 'casa']].map(([n, tipo, c]) => `<div class="grupo" style="--c:var(--${c})"><h3>${n}</h3><ul>${FATOS.filter(f => f[3] === tipo).map(([h, , , , t, d]) => `<li><b>${t}</b><small>${[h, d].filter(Boolean).join(' · ')}</small></li>`).join('')}</ul></div>`).join('');

const TELAS = {
  dia() {
    const hoje = E.dia === HOJE, h = humorDo(11, E.dia);
    return `<div class="capa"><div class="folhas"><span class="fita"></span>
    <section class="folha">
      <div class="dia-cab"><span class="titulo dia-num">${E.dia}</span><div><small>dezembro 2026</small><b>${SEMANA[(E.dia + 1) % 7]}</b></div>
        <div class="nav-dia"><button data-dia="-1" aria-label="Dia anterior"><i data-lucide="chevron-left"></i></button><button data-dia="1" aria-label="Próximo dia"><i data-lucide="chevron-right"></i></button></div></div>
      ${seletorHumor()}
      <div class="pautado">${(hoje ? REGISTROS : h == null ? [] : [{ h: '21:10', t: 'Dia tranquilo. Resolvi o que faltava e li um pouco antes de dormir.' }]).map(r => `<article class="registro"><time>${r.h}</time><div><p contenteditable>${r.t}</p>
        ${r.fotos ? `<div class="fotos">${r.fotos.map(([l, bg, rot]) => `<div class="foto" style="--r:${rot};--bg:${bg}"><i style="background:${bg}"></i><small>${l}</small></div>`).join('')}</div>` : ''}</div></article>`).join('')}
        <div class="escrever"><time></time><textarea placeholder="${hoje ? 'Escreva, ou use o microfone do teclado para ditar…' : 'Escreva sobre este dia…'}"></textarea>
        <div class="esc-acoes"><button class="pill cheio" data-guardar><i data-lucide="check"></i>Guardar</button><button class="pill" data-aviso="Abre a câmera ou a galeria"><i data-lucide="image-plus"></i>Foto</button><small>A hora entra sozinha e pode ser mudada.</small></div></div>
      </div>
    </section>
    <section class="folha">
      <div class="folha-rot"><h2 class="titulo">O que aconteceu</h2><button class="pill" data-linha><i data-lucide="${E.linha ? 'eye-off' : 'eye'}"></i>${E.linha ? 'Ocultar' : 'Mostrar'}</button></div>
      ${E.linha ? `<div class="formatos">${[['hora', 'A · Por hora'], ['assunto', 'B · Por assunto']].map(([k, n]) => `<button class="pill${E.formato === k ? ' cheio' : ''}" data-formato="${k}">${n}</button>`).join('')}</div>
      ${E.formato === 'hora' ? linhaHora() : linhaAssunto()}` : `<p class="oculta">Escondido. A escolha fica guardada.</p>`}
      <div class="ano"><small>Há um ano · 9 de dezembro de 2025</small><p>“Primeiro dia no apartamento novo. Só colchão, café e caixas, e mesmo assim parecia casa.”</p></div>
    </section></div></div>
    <p class="nota-proto">Treino, lugares, pessoas e mídia entram aqui quando esses módulos existirem.</p>`;
  },
  cal() {
    const vazios = 2; // 1/12/2026 é terça
    return `<div class="capa"><div class="folhas uma"><span class="fita"></span><section class="folha">
      <div class="cal-cab"><button class="pill" data-aviso="Volta um mês" aria-label="Mês anterior"><i data-lucide="chevron-left"></i></button><h2 class="titulo">Dezembro</h2><button class="pill" data-aviso="Avança um mês" aria-label="Próximo mês"><i data-lucide="chevron-right"></i></button>
        <div class="legenda">${HUMORES.map(([n, c]) => `<span style="--c:${c}"><i></i>${n}</span>`).join('')}</div></div>
      <div class="grade">${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map(s => `<b>${s}</b>`).join('')}
        ${Array(vazios).fill('<span class="d fora"></span>').join('')}
        ${Array.from({ length: 31 }, (_, i) => { const d = i + 1, h = d === HOJE ? E.humor : humorDo(11, d);
          return `<button class="d${h != null ? ' h' : ''}${d === HOJE ? ' hoje' : ''}" ${h != null ? `style="--c:${HUMORES[h][1]}"` : ''} data-ir="${d}">${d}<small>${d <= HOJE && h != null ? (d % 3 === 0 ? '2 fotos' : '1 registro') : ''}</small></button>`; }).join('')}
      </div>
    </section></div></div><p class="nota-proto">Dia sem humor fica só com o contorno. Tocar num dia abre a página dele.</p>`;
  },
  retro() {
    const meses = 'jan fev mar abr mai jun jul ago set out nov dez'.split(' ');
    return `<div class="capa"><div class="folhas uma"><span class="fita"></span><section class="folha">
      <div class="titulo retro-ano">2026</div>
      <div class="nums">${[['214', 'dias com página'], ['388', 'registros'], ['162', 'fotos'], ['23', 'maior sequência de dias']].map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('')}</div>
      <div class="pixels">${meses.map((m, i) => `<span>${m}</span>${Array.from({ length: 31 }, (_, d) => { const h = d + 1 > new Date(2026, i + 1, 0).getDate() ? null : humorDo(i, d + 1); return h == null ? '<i></i>' : `<i style="--c:${HUMORES[h][1]}"></i>`; }).join('')}`).join('')}</div>
      <div class="retro-meio"><div><h3 class="titulo">Seu ano em humor</h3>${HUMORES.map(([n, c], i) => `<div class="barra" style="--c:${c};--w:${[8, 20, 48, 100, 62][i]}%"><span>${n}</span><i></i><span>${[9, 21, 52, 91, 41][i]}</span></div>`).reverse().join('')}</div>
        <div><h3 class="titulo">Dias para reler</h3>${[['14 mar', 'Fechei o contrato do apartamento.'], ['2 jun', 'Primeira corrida de 10 km.'], ['21 set', 'Feriado na praia com a família.']].map(([d, t]) => `<div class="marcante"><time>${d}</time><span>${t}</span></div>`).join('')}</div></div>
      <div class="fotos" style="margin-top:34px">${['#2f6f8f,#e8d7a8', '#3d5a2a,#b9c46a', '#7a2f3b,#f0a07a', '#20263f,#8a7bd1', '#a8632c,#f4d58d'].map((g, i) => `<div class="foto" style="--r:${[-3, 2, -1, 3, -2][i]}deg"><i style="background:linear-gradient(150deg,${g})"></i><small>${meses[i * 2 + 1]}</small></div>`).join('')}</div>
    </section></div></div><p class="nota-proto">“Dias para reler” são os de humor Ótimo com mais texto e foto. Conta simples, sem IA.</p>`;
  },
  cadernos() {
    if (E.nota) return editor();
    const CADS = [['Casa', '#b0642f', 8], ['Ideias', '#2b2523', 14], ['Receitas da família', '#6e2f3c', 5], ['Estudos de fotografia', '#2f4a63', 11]];
    const N = [['Reforma do banheiro', 'Orçamento do azulejista, medidas do nicho e o que perguntar.', 'Casa · hoje', '#b0642f', 1], ['Lista de presentes', 'Marina: livro de cozinha. Pai: ferramenta que ele perdeu.', 'Ideias · ontem', '#2b2523', 1], ['Manutenção do carro', 'Troca de óleo a cada 10 mil km. Próxima revisão em junho.', 'Casa · 2 dez', '#b0642f'], ['Bolo de fubá da vó', '3 ovos, 1 xícara de fubá, erva-doce.', 'Receitas da família · 28 nov', '#6e2f3c'], ['Regra dos terços', 'Linha do horizonte nunca no meio, a não ser de propósito.', 'Estudos de fotografia · 20 nov', '#2f4a63']]
      .filter(n => !E.caderno || n[2].startsWith(E.caderno));
    const q = E.busca.trim(), marca = t => q ? t.replace(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), m => `<mark>${m}</mark>`) : t;
    const achadas = N.filter(n => !q || (n[0] + n[1]).toLowerCase().includes(q.toLowerCase()));
    const cartao = n => `<button class="nota" style="--cor:${n[3]}" data-nota><b>${marca(n[0])}</b><p>${marca(n[1])}</p><small>${n[2]}</small></button>`;
    const fix = achadas.filter(n => n[4]), resto = achadas.filter(n => !n[4]);
    return `<div class="filtros"><label class="campo-busca-tx"><i data-lucide="search"></i><input id="q" placeholder="Buscar no texto" value="${q}"></label></div>
      <div class="prateleira">${CADS.map(([n, c, q2]) => `<button class="cad" style="--cor:${c}" aria-pressed="${E.caderno === n}" data-cad="${n}"><b>${n}</b><small>${q2} notas</small></button>`).join('')}<button class="cad novo" data-aviso="Dá um nome e escolhe a cor da capa">+ Caderno</button></div>
      ${fix.length ? `<h3 class="sec"><i data-lucide="pin"></i>Fixadas</h3><div class="notas">${fix.map(cartao).join('')}</div>` : ''}
      <h3 class="sec">${E.caderno || 'Recentes'}</h3><div class="notas">${resto.map(cartao).join('') || '<p class="suave">Nada encontrado.</p>'}</div>`;
  },
  artigos() {
    if (E.artigo) return artigo();
    const col = { Ideia: [['Por que cozinhar em casa mudou meu mês', '40 palavras']], Rascunho: [['Correr sem relógio', '620 palavras · ontem'], ['Um armário menor', '310 palavras · 1 dez']], Revisão: [['O ano em que aprendi a anotar', '1.240 palavras · hoje']], Finalizado: [['Guia da minha cafeteira', '880 palavras · 12 out']] };
    return `<div class="fluxo">${Object.entries(col).map(([n, l]) => `<section class="col"><h3 class="titulo">${n}<span>${l.length}</span></h3>${l.map(([t, s]) => `<button class="art" data-art="${t}"><b>${t}</b><small>${s}</small></button>`).join('')}</section>`).join('')}</div>`;
  },
};

const menuBloco = () => E.menu === '/' ? `<div class="menu">${[['type', 'Texto', ''], ['heading', 'Título', '#'], ['list', 'Lista', '-'], ['list-checks', 'Tarefa a marcar', '[]'], ['quote', 'Citação', '>'], ['minus', 'Divisor', '---'], ['image', 'Foto', '']].map(([i, n, a]) => `<button data-menu=""><i data-lucide="${i}"></i>${n}<small>${a}</small></button>`).join('')}</div>`
  : E.menu === '@' ? `<div class="menu">${[['calendar', 'Revisão do carro', 'evento'], ['circle-check', 'Ligar para a clínica', 'tarefa'], ['chef-hat', 'Bolo de fubá', 'receita'], ['shirt', 'Camisa linho branca', 'peça'], ['sticky-note', 'Manutenção do carro', 'nota'], ['book-open', '9 de dezembro', 'diário']].map(([i, n, t]) => `<button data-menu=""><i data-lucide="${i}"></i>${n}<small>${t}</small></button>`).join('')}</div>` : '';
const arroba = (c, i, t) => `<a href="#" class="arroba" style="--c:var(--${c})" contenteditable="false" data-aviso="Abre ${t}"><i data-lucide="${i}"></i>${t}</a>`;

function editor() {
  return `<div class="editor"><div class="ed-topo"><button class="voltar" data-voltar><i data-lucide="arrow-left"></i>Casa</button>
      <button class="btn-ic" aria-pressed="true" aria-label="Fixada" data-aviso="Fixar ou soltar a nota"><i data-lucide="pin"></i></button><button class="btn-ic" aria-label="Mudar de caderno" data-aviso="Mover para outro caderno"><i data-lucide="book-marked"></i></button></div>
    <div class="capa"><div class="folhas uma"><span class="fita"></span><section class="folha">
      <h2 class="titulo ed-titulo" contenteditable>Reforma do banheiro</h2>
      <div class="blocos pautado">
        <p contenteditable>Falar com o azulejista antes do dia 15. Ele vem junto da ${arroba('hoje', 'circle-check', 'tarefa Medir o box')}.</p>
        <h3 contenteditable>Medidas</h3>
        <div class="li" contenteditable>Parede do chuveiro: 1,40 × 2,60 m</div>
        <div class="li" contenteditable>Nicho: 60 × 30 cm, a 1,10 m do chão</div>
        <label class="todo"><input type="checkbox" checked><span contenteditable>Pedir 2 orçamentos</span></label>
        <label class="todo"><input type="checkbox"><span contenteditable>Escolher o rejunte</span></label>
        <hr>
        <blockquote contenteditable>Comprar 10% de piso a mais para as perdas.</blockquote>
        <p contenteditable>Ver também ${arroba('eu', 'sticky-note', 'Manutenção da casa')} e o ${arroba('casa', 'wrench', 'registro do vazamento')}.</p>
        <p contenteditable data-linha-nova>Digite / para blocos ou @ para citar um item…</p>
        ${menuBloco()}
      </div></section></div></div>
    <div class="ed-barra"><button data-menu="/" title="Blocos"><i data-lucide="plus"></i></button><button data-menu="@" title="Citar"><i data-lucide="at-sign"></i></button><button data-aviso="Negrito"><b>N</b></button><button data-aviso="Itálico"><i data-lucide="italic"></i></button><button data-aviso="Sobe o bloco"><i data-lucide="arrow-up"></i></button><button data-aviso="Desce o bloco"><i data-lucide="arrow-down"></i></button><button data-aviso="Desfaz"><i data-lucide="undo-2"></i></button></div></div>`;
}

function artigo() {
  return `<div class="ed-topo"><button class="voltar" data-voltar><i data-lucide="arrow-left"></i>Artigos</button><button class="pill" style="background:var(--superficie)" data-foco><i data-lucide="focus"></i>${document.documentElement.classList.contains('foco') ? 'Sair do foco' : 'Modo foco'}</button></div>
    <div class="etapas">${['Ideia', 'Rascunho', 'Revisão', 'Finalizado'].map(n => `<button class="filtro" aria-pressed="${n === 'Revisão'}" data-aviso="Move para ${n} e guarda uma versão">${n}</button>`).join('')}</div>
    <div class="art-tela"><div><div class="editor"><div class="capa"><div class="folhas uma"><section class="folha">
      <h2 class="titulo ed-titulo" contenteditable>${E.artigo}</h2>
      <div class="blocos pautado"><p contenteditable>Durante anos achei que anotar era coisa de gente organizada. Descobri o contrário: eu anoto porque esqueço.<sup>[1]</sup></p>
        <h3 contenteditable>O primeiro caderno</h3><p contenteditable>Comecei com uma linha por dia. Sem método, sem etiqueta, sem culpa. Em um mês já relia o que tinha escrito.<sup>[2]</sup></p>
        <p contenteditable>O que ficou não foi o sistema, foi o hábito de parar dois minutos.</p></div>
    </section></div></div></div></div>
    <aside class="lado">
      <div class="bloco"><div class="contagem">1.240</div><span class="suave">palavras · 7.380 caracteres · 6 min de leitura</span></div>
      <div class="bloco"><h3 class="sec">Referências</h3><ol><li>Como Fazer Anotações Inteligentes<small>Sönke Ahrens, livro</small></li><li>Sobre cadernos de bolso<small>exemplo.com/cadernos</small></li></ol><button class="pill" data-aviso="Título, autor e link" style="margin-top:10px"><i data-lucide="plus"></i>Referência</button></div>
      <div class="bloco"><h3 class="sec">Versões</h3>${[['Hoje, 09:12', 'foi para Revisão'], ['1 dez, 22:40', 'salva por você'], ['24 nov, 19:03', 'foi para Rascunho']].map(([d, t]) => `<div class="ver"><span>${d}<small>${t}</small></span><button data-aviso="Mostra a versão; restaurar guarda a atual antes">Ver</button></div>`).join('')}<button class="pill" data-aviso="Versão guardada"><i data-lucide="save"></i>Guardar versão</button></div>
      <div class="bloco"><h3 class="sec">Exportar</h3><div class="exportar"><button data-aviso="Baixa .docx">Word</button><button data-aviso="Abre a impressão: salvar como PDF">PDF</button><button data-aviso="Baixa .md">Markdown</button></div></div>
    </aside></div>`;
}

function render() {
  const html = document.documentElement;
  if (!E.artigo) html.classList.remove('foco');
  document.getElementById('tela').innerHTML = cabecalho() + TELAS[E.aba]();
  document.querySelectorAll('.lateral .item').forEach(a => a.classList.toggle('ativo', a.querySelector('.rotulo').textContent === (E.secao === 'diario' ? 'Diário' : 'Anotações')));
  lucide.createIcons();
}

function irSecao(secao) { Object.assign(E, { secao, aba: secao === 'diario' ? 'dia' : 'cadernos', nota: false, artigo: null, menu: null }); html.classList.remove('tudo-aberto'); render(); scrollTo(0, 0); }

function abrirCriar() {
  const d = document.querySelector('dialog.criar');
  if (E.secao !== 'diario') {
    if (E.aba === 'artigos') E.artigo = 'Artigo sem título'; else E.nota = true;
    return render();
  }
  d.innerHTML = `<div class="dlg-topo"><h2 class="titulo dlg-titulo">Agora</h2><button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <textarea rows="4" placeholder="O que aconteceu? Funciona sem internet."></textarea>${seletorHumor()}
    <div class="dlg-rodape"><button class="botao secundario" data-aviso="Abre a câmera ou a galeria"><i data-lucide="image-plus"></i>Foto</button><button class="botao" data-guardar><i data-lucide="check"></i>Guardar</button></div>`;
  d.showModal(); lucide.createIcons();
}

document.addEventListener('DOMContentLoaded', () => {
  // O menu do protótipo: Diário e Anotações navegam aqui.
  document.querySelectorAll('.lateral .item').forEach(a => {
    const nome = a.querySelector('.rotulo').textContent;
    if (nome === 'Diário' || nome === 'Anotações') { a.removeAttribute('data-breve'); a.querySelector('.breve')?.remove(); a.dataset.secao = nome === 'Diário' ? 'diario' : 'notas'; }
    else if (!a.hasAttribute('data-breve')) a.dataset.aviso = `${nome} já existe; este protótipo é só Diário e Anotações`;
  });
  render();

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-secao],[data-aba],[data-aviso],[data-criar],[data-humor],[data-dia],[data-ir],[data-linha],[data-formato],[data-guardar],[data-sync],[data-cad],[data-nota],[data-voltar],[data-art],[data-foco],[data-menu],[data-acao="busca-d"]');
    if (!el) return;
    const ds = el.dataset;
    e.preventDefault();
    if (ds.secao) return irSecao(ds.secao);
    if (ds.aviso) return aviso(ds.aviso);
    if (ds.criar != null) return abrirCriar();
    if (ds.acao === 'busca-d') {
      if (E.secao === 'diario') return aviso('Busca no texto do diário: lista os dias com o trecho marcado');
      Object.assign(E, { aba: 'cadernos', nota: false, artigo: null }); render(); return document.getElementById('q').focus();
    }
    if (ds.humor != null) {
      E.humor = E.humor === +ds.humor ? null : +ds.humor;
      const caixa = el.closest('.humor'); caixa.outerHTML = seletorHumor(); return;
    }
    if (ds.guardar != null) { document.querySelector('dialog.criar').close(); return aviso(E.online ? 'Guardado' : 'Guardado no aparelho; sobe quando voltar a internet'); }
    if (ds.aba) Object.assign(E, { aba: ds.aba, nota: false, artigo: null, menu: null });
    if (ds.dia) E.dia = Math.max(1, Math.min(HOJE, E.dia + +ds.dia));
    if (ds.ir) { if (+ds.ir > HOJE) return aviso('Esse dia ainda não chegou'); E.dia = +ds.ir; E.aba = 'dia'; }
    if (ds.linha != null) E.linha = !E.linha;
    if (ds.formato) E.formato = ds.formato;
    if (ds.sync != null) E.online = !E.online;
    if (ds.cad) E.caderno = E.caderno === ds.cad ? null : ds.cad;
    if (ds.nota != null) E.nota = true;
    if (ds.voltar != null) Object.assign(E, { nota: false, artigo: null, menu: null });
    if (ds.art) E.artigo = ds.art;
    if (ds.foco != null) document.documentElement.classList.toggle('foco');
    if (ds.menu != null) E.menu = E.menu === ds.menu ? null : ds.menu || null;
    render();
  });
  document.addEventListener('input', e => {
    if (e.target.id === 'q') { E.busca = e.target.value; render(); const q = document.getElementById('q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
    if (e.target.matches('[data-linha-nova]')) { const t = e.target.textContent; if (t.endsWith('/') || t.endsWith('@')) { E.menu = t.slice(-1); e.target.insertAdjacentHTML('afterend', menuBloco()); lucide.createIcons(); } }
  });
});
