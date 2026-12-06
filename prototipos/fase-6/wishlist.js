// Wishlist: dados, item, adicionar e arquivo. Cada direção define TELAS.vitrine.
const OBJ = {
  fone: '<path d="M20 62V50a30 30 0 0 1 60 0v12" fill="none" stroke="C" stroke-width="8"/><rect x="12" y="56" width="20" height="30" rx="9" fill="C"/><rect x="68" y="56" width="20" height="30" rx="9" fill="C"/>',
  cadeira: '<rect x="30" y="8" width="40" height="46" rx="12" fill="C"/><rect x="22" y="56" width="56" height="12" rx="6" fill="C"/><path d="M50 68v16M28 92l22-8 22 8" fill="none" stroke="C" stroke-width="6" stroke-linecap="round"/>',
  tenis: '<path d="M8 62q1-20 16-20l18-4q8 12 24 12l18 4q10 4 8 16H8z" fill="C"/><path d="M6 70h88v10H6z" fill="#e9e9e9"/>',
  luminaria: '<path d="M30 12h36l14 28H16z" fill="C"/><path d="M48 40v44M30 90h36" stroke="C" stroke-width="7" stroke-linecap="round"/>',
  potinhos: '<rect x="8" y="46" width="26" height="42" rx="6" fill="C"/><rect x="38" y="32" width="26" height="56" rx="6" fill="C"/><rect x="68" y="56" width="24" height="32" rx="6" fill="C"/><path d="M8 52h26M38 38h26M68 62h24" stroke="#0004" stroke-width="5"/>',
  jaqueta: '<path d="M33 8 44 5l6 6 6-6 11 3 16 22 6 44-10 2-8-34v52H29V40l-8 34-10-2 6-44z" fill="C"/><path d="M50 11v83" stroke="#0005" stroke-width="2"/>',
  cafe: '<rect x="22" y="12" width="56" height="76" rx="8" fill="C"/><rect x="32" y="42" width="36" height="34" fill="#0006"/><rect x="42" y="56" width="16" height="18" rx="3" fill="#fff"/><circle cx="50" cy="26" r="6" fill="#fff9"/>',
};
const obj = i => `<svg class="obj" viewBox="0 0 100 100" aria-hidden="true">${OBJ[i.desenho].replaceAll('"C"', `"${i.cor}"`)}</svg>`;
const I = (id, desenho, cor, nome, cat, pri, desde, lojas, o = {}) => ({ id, desenho, cor, nome, cat, pri, desde, lojas, ...o });
const ITENS = [
  I(1, 'fone', '#5a6070', 'Fone com cancelamento de ruído', 'Eletrônicos', 1, d(9, 2), [['Loja Sonora', 1299], ['Mercado Livre', 1389], ['Amazon', 1349]], { antes: 1499, hist: [1499, 1499, 1549, 1499, 1429, 1399, 1299] }),
  I(2, 'cadeira', '#4a6a8a', 'Cadeira de escritório', 'Casa', 1, d(7, 15), [['Mobly', 1150], ['Tok&Stok', 1290]], { hist: [1190, 1190, 1150, 1150, 1150, 1150] }),
  I(3, 'luminaria', '#e0a43a', 'Luminária de piso', 'Casa', 3, d(11, 22), [['Etna', 289]], { hist: [289, 289, 289, 289] }),
  I(4, 'potinhos', '#7fb8a8', 'Potes herméticos (6)', 'Casa', 2, d(11, 1), [['Amazon', 119.9], ['Camicado', 149]], { antes: 139.9, hist: [139.9, 139.9, 139.9, 129, 119.9] }),
  I(5, 'tenis', '#c0623e', 'Tênis de corrida', 'Roupas', 2, d(10, 5), [['Centauro', 599], ['Netshoes', 629]], { roupa: true, hist: [649, 599, 629, 599] }),
  I(6, 'jaqueta', '#5d6b45', 'Jaqueta corta-vento', 'Roupas', 3, d(12, 1), [['Brechó (sem link)', 180]], { roupa: true, hist: [180] }),
  I(7, 'cafe', '#b4443c', 'Cafeteira espresso', 'Cozinha', 2, d(6, 20), [['Magalu', 849], ['Amazon', 899]], { hist: [799, 799, 849, 899, 849] }),
];
const preco = i => Math.min(...i.lojas.map(l => l[1]));
const caiu = i => i.antes ? Math.round((1 - preco(i) / i.antes) * 100) : 0;
const espera = i => diasDesde(i.desde);
const PRI = ['', 'Quero muito', 'Quero', 'Um dia'];
const CAIXINHA = 900;
const topo = () => `<div class="placar-m"><div><b>${ITENS.length}</b><span>na lista</span></div><div><b>${CAIXINHA}</b><span>reais na caixinha</span></div><div><b>${ITENS.filter(caiu).length}</b><span>baixaram de preço</span></div></div>
  <div class="filtros" style="margin-top:16px">${['Tudo', ...new Set(ITENS.map(i => i.cat))].map(c => `<button class="filtro" data-cat="${c}" aria-pressed="${(E.cat || 'Tudo') === c}">${c}</button>`).join('')}</div>`;
const filtrados = () => ITENS.filter(i => !E.cat || E.cat === 'Tudo' || i.cat === E.cat).sort((a, b) => a.pri - b.pri);
const queda = i => caiu(i) ? `<em class="queda">baixou ${caiu(i)}%</em>` : '';

const grafico = h => {
  const min = Math.min(...h), max = Math.max(...h);
  const y = v => max === min ? 40 : 70 - (v - min) / (max - min) * 55, x = k => h.length === 1 ? 150 : 8 + k * 284 / (h.length - 1);
  return `<svg class="hist" viewBox="0 0 300 80"><polyline points="${h.map((v, k) => `${x(k)},${y(v)}`).join(' ')}"/>${h.map((v, k) => `<circle cx="${x(k)}" cy="${y(v)}" r="3.5"/>`).join('')}</svg><div class="hist-l"><span>menor ${reais(min)}</span><span>maior ${reais(max)}</span></div>`;
};

function ficha(i) {
  const falta = Math.max(0, preco(i) - CAIXINHA);
  abrir('Item', `<div class="item-topo"><div class="palco">${obj(i)}</div><div><b class="nome-g">${i.nome}</b><div class="preco-g">${reais(preco(i))} ${queda(i)}</div>
    <div class="chips"><span class="chip">${i.cat}</span><span class="chip">${PRI[i.pri]}</span><span class="chip">${ic('clock')}${espera(i)} dias na lista</span></div></div></div>
    ${espera(i) > 60 ? `<div class="bloco ainda"><b>Ainda quero?</b> Faz ${espera(i)} dias.<div class="acoes"><button class="botao secundario" data-aviso="Fica na lista; pergunto de novo mais tarde">Quero</button><button class="botao secundario" data-aviso="Vai para o arquivo como desistido">Desisti</button></div></div>` : ''}
    <div class="bloco"><div class="rot">Lojas<small>conferido hoje, 6h</small></div>${[...i.lojas].sort((a, b) => a[1] - b[1]).map(([n, v], k) => `<div class="linha-l">${ic(k ? 'store' : 'star')}<span><b>${n}</b><small>${n.includes('Mercado') ? 'não deixa conferir sozinho: atualize à mão' : n.includes('sem link') ? 'preço anotado à mão' : 'preço conferido pelo link'}</small></span><b>${reais(v)}</b></div>`).join('')}<div class="acoes"><button class="botao secundario" data-aviso="Cola o link; se a loja deixar, preço e foto vêm sozinhos">+ Loja</button></div></div>
    <div class="bloco"><div class="rot">Histórico do menor preço</div>${grafico(i.hist)}</div>
    <div class="bloco"><div class="rot">Caixinha<small>${reais(CAIXINHA)} de ${reais(preco(i))}</small></div><div class="tubo"><i style="width:${Math.min(100, CAIXINHA / preco(i) * 100)}%"></i></div><p class="suave" style="margin-top:8px">${falta ? `Faltam ${reais(falta)}.` : 'Dá para comprar com a caixinha.'}</p></div>
    <div class="acoes"><button class="botao" data-comprei="${i.id}">${ic('check')}Comprei</button><button class="botao secundario" data-aviso="Abre o simulador de Finanças já com ${reais(preco(i))}">${ic('calculator')}Simular compra</button></div>`);
}
TELAS.arquivo = () => `<div class="bloco">${[['Teclado mecânico', 'comprei em 12 nov', 'R$ 420'], ['Tapete da sala', 'comprei em 3 set', 'R$ 310'], ['Drone', 'desisti em 20 ago', '']].map(([n, s, v]) => `<div class="linha-l">${ic(s.startsWith('desisti') ? 'x' : 'package-check')}<span><b>${n}</b><small>${s}</small></span><b>${v}</b></div>`).join('')}</div>`;
CLIQUES.push(t => {
  const c = t.closest('[data-cat]'); if (c) { E.cat = c.dataset.cat; render(); return true; }
  const m = t.closest('[data-comprei]');
  if (m) {
    const i = ITENS.find(x => x.id === +m.dataset.comprei);
    abrir('Comprei', `<b>${i.nome}</b><label class="campo-t">Quanto pagou<input value="${preco(i)}"></label><p class="suave" style="margin-top:10px">Não lança nada em Finanças.</p>${i.roupa ? '<label class="linha-l"><input type="checkbox" checked><span><b>Pôr no Guarda-roupa</b></span><span></span></label>' : ''}<div class="acoes"><button class="botao" data-aviso="Vai para o arquivo com o preço pago">Arquivar</button></div>`);
    return true;
  }
  const i = t.closest('[data-item]'); if (i) { ficha(ITENS.find(x => x.id === +i.dataset.item)); return true; }
});
window.PAGINA = { titulo: 'Wishlist', novo: '+ Item', abas: [['vitrine', 'Lista'], ['arquivo', 'Arquivo']],
  criar: () => abrir('Quero', `<label class="campo-t">Link da loja<input autofocus placeholder="Cole aqui, ou deixe vazio"></label><label class="campo-t">Nome<input placeholder="Preenchido pelo link quando a loja deixa"></label><label class="campo-t">Preço<input placeholder="R$"></label><div class="acoes"><button class="botao" data-aviso="Entra na lista">Guardar</button><button class="botao secundario">${ic('image-plus')}Foto</button></div>`) };
