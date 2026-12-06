// Pessoas: dados, ficha, aniversários, árvore e importação. Cada direção define TELAS.mural.
const COR = ['#ffb4a2', '#9bd1ff', '#c9e88a', '#ffd66b', '#d8b4fe', '#7fe0cf', '#ffc2dd', '#b8c4ff'];
const GRUPOS = ['Família', 'Faculdade', 'Academia', 'Bairro'];
const P = (id, nome, grupo, aniv, visto, o = {}) => ({ id, nome, grupo, aniv, visto, cor: COR[id % 8], ...o });
const PESSOAS = [
  P(1, 'Marina Alves', 'Faculdade', d(12, 14, 1996), d(11, 28), { apelido: 'Má', cidade: 'São Paulo', gostos: 'Vinho tinto, cerâmica. Sem camarão.', lembrar: 45 }),
  P(2, 'Rafael Nunes', 'Academia', d(12, 22, 1993), d(12, 5), { gostos: 'Café coado, corrida' }),
  P(3, 'Dona Célia', 'Família', d(1, 8, 1958), d(11, 15), { apelido: 'Vó', cidade: 'Santos', gostos: 'Pudim, orquídeas. Sem açúcar demais.', lembrar: 30 }),
  P(4, 'Paulo Soares', 'Família', d(3, 19, 1968), d(12, 6), { apelido: 'Pai' }),
  P(5, 'Lúcia Soares', 'Família', d(7, 2, 1970), d(12, 6), { apelido: 'Mãe' }),
  P(6, 'Bia Soares', 'Família', d(9, 27, 2001), d(10, 11), { cidade: 'Campinas' }),
  P(7, 'Thiago Prado', 'Faculdade', d(2, 3, 1995), d(5, 2), { cidade: 'Curitiba', lembrar: 90 }),
  P(8, 'Júlia Ramos', 'Faculdade', d(4, 30, 1997), d(9, 20)),
  P(9, 'Caio Mendes', 'Academia', null, d(12, 3)),
  P(10, 'Seu Antônio', 'Bairro', d(12, 11, 1960), d(12, 8), { gostos: 'Futebol de botão' }),
  P(11, 'Renata Lima', 'Bairro', d(6, 15, 1990), d(8, 14)),
  P(12, 'Igor Teixeira', 'Faculdade', d(11, 20, 1994), null),
];
const pessoa = id => PESSOAS.find(p => p.id === +id);
const curto = p => p.apelido || p.nome.split(' ')[0];
const proximo = a => { const x = new Date(2026, a.getMonth(), a.getDate()); if (x < HOJE) x.setFullYear(2027); return x; };
const faltam = a => Math.round((proximo(a) - HOJE) / 864e5);
const atrasada = p => p.lembrar && (!p.visto || diasDesde(p.visto) > p.lembrar);
// Retrato desenhado (no app é a foto; sem foto, é isto com a inicial).
const retrato = (p, cls = '') => `<svg class="retrato ${cls}" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${p.cor}"/><circle cx="50" cy="40" r="19" fill="#0003"/><path d="M14 100q4-36 36-36t36 36z" fill="#0003"/><text x="50" y="48" text-anchor="middle" font-size="22" font-weight="900" font-style="italic" fill="#000">${curto(p)[0]}</text></svg>`;
const linhaP = (p, direita = '') => `<button class="linha-l" data-pessoa="${p.id}"><span class="mini-r">${retrato(p)}</span><span><b>${p.nome}</b><small>${p.grupo} · visto ${ha(p.visto)}</small></span><small>${direita}</small></button>`;

const proximos = n => PESSOAS.filter(p => p.aniv).sort((a, b) => faltam(a.aniv) - faltam(b.aniv)).slice(0, n);
const listaAniv = n => proximos(n).map(p => `<button class="linha-l" data-pessoa="${p.id}"><span class="data-q">${p.aniv.getDate()}<small>${MESES[p.aniv.getMonth()]}</small></span><span><b>${p.nome}</b><small>faz ${proximo(p.aniv).getFullYear() - p.aniv.getFullYear()} anos</small></span><small>em ${faltam(p.aniv)} dias</small></button>`).join('');
const ladoAvisos = () => `<div class="pilha"><div class="bloco"><div class="rot">Próximos aniversários</div>${listaAniv(3)}</div>
  <div class="bloco"><div class="rot">Faz tempo<small>só quem você marcou</small></div>${PESSOAS.filter(atrasada).map(p => linhaP(p)).join('') || '<div class="livre">Tudo em dia.</div>'}</div></div>`;

TELAS.aniversarios = () => { const [um, ...resto] = proximos(99); const idade = p => proximo(p.aniv).getFullYear() - p.aniv.getFullYear();
  return `<section class="niver-heroi"><div class="polaroide">${retrato(um)}<span>${curto(um)}</span></div><div><h2 class="titulo">${um.nome}</h2><p>faz ${idade(um)} anos em ${dm(um.aniv)}</p><p>Ideias de presente: livro de receitas</p>${um.gostos ? `<p>Gosta: ${um.gostos}</p>` : ''}<button class="botao" data-pessoa="${um.id}">Abrir ficha</button></div><div class="conta"><b class="titulo">${faltam(um.aniv)}</b>dias</div></section>
  <div class="rot">Nos próximos três meses</div><div class="niver-tira">${resto.filter(p => faltam(p.aniv) <= 90).map(p => `<button data-pessoa="${p.id}"><b class="titulo">${dm(p.aniv)}</b><strong>${curto(p)}</strong><small>faz ${idade(p)} · em ${faltam(p.aniv)} dias</small><i style="--p:${Math.round((1 - faltam(p.aniv) / 90) * 100)}%"></i></button>`).join('')}</div>
  <div class="rot">O ano todo</div><div class="meses">${MESES.map((m, i) => (i + 11) % 12).map(m => { const l = PESSOAS.filter(p => p.aniv?.getMonth() === m).sort((a, b) => a.aniv.getDate() - b.aniv.getDate()); return l.length ? `<div class="bloco"><div class="rot">${MESES[m]}<small>${l.length}</small></div>${l.map(p => `<button class="linha-l" data-pessoa="${p.id}"><span class="mini-r">${retrato(p)}</span><span><b>${curto(p)}</b><small>dia ${p.aniv.getDate()}</small></span><span></span></button>`).join('')}</div>` : ''; }).join('')}</div>`; };

const no = id => `<button class="no" data-pessoa="${id}">${retrato(pessoa(id))}<b>${curto(pessoa(id))}</b></button>`;
TELAS.arvore = () => `<div class="bloco arvore"><div class="geracao"><div class="casal">${no(3)}<span class="no vazio-no">avô</span></div></div><div class="desce"></div>
  <div class="geracao"><div class="casal">${no(4)}${no(5)}</div></div><div class="desce"></div>
  <div class="geracao"><span class="no voce">Você</span>${no(6)}</div></div><p class="suave nota">Opcional: só aparece quem você ligar como pai, mãe, filho ou par.</p>`;

const FONTES = [['contact', 'Google Contatos', 'arquivo .vcf ou .csv'], ['smartphone', 'Contatos do iPhone', 'arquivo .vcf'], ['instagram', 'Instagram', 'pasta "seguindo" do download'], ['facebook', 'Facebook', 'lista de amigos do download']];
const ACHADOS = [['Ana Beatriz Costa', 'telefone, 4 abr', 1], ['Marina Alves', 'já está no mural: completar telefone', 1], ['Pizzaria do Zé', 'parece empresa', 0], ['Gustavo Reis', 'e-mail', 0], ['Helena Duarte', 'telefone, 19 ago', 1]];
TELAS.importar = () => E.fonte ? `<div class="bloco"><div class="rot">248 contatos no arquivo<small>3 marcados</small></div><div class="filtros"><button class="filtro" aria-pressed="true">Todos</button><button class="filtro">Com aniversário</button><button class="filtro">Já no mural</button></div>
  ${ACHADOS.map(([n, s, m]) => `<label class="linha-l"><input type="checkbox" ${m ? 'checked' : ''}><span><b>${n}</b><small>${s}</small></span><span></span></label>`).join('')}
  <div class="acoes"><button class="botao" data-aviso="Só os marcados entram. O arquivo não sai do aparelho.">Trazer os 3 marcados</button><button class="botao secundario" data-fonte="">Voltar</button></div></div>`
  : `<div class="fontes">${FONTES.map(([i, n, s]) => `<button class="bloco" data-fonte="${n}">${ic(i === 'instagram' || i === 'facebook' ? 'at-sign' : i)}<b>${n}</b><small class="suave">${s}</small></button>`).join('')}</div><p class="suave nota">O arquivo é lido no seu aparelho. Nada de Pessoas vai para o Gemini nem para outro serviço.</p>`;

function ficha(p) {
  abrir(curto(p), `<div class="ficha-topo"><div class="polaroide">${retrato(p)}<span>${curto(p)}</span></div><div><b class="nome-g">${p.nome}</b><div class="chips"><span class="chip">${p.grupo}</span>${p.aniv ? `<span class="chip">${ic('cake')}${dm(p.aniv)}</span>` : ''}${p.cidade ? `<span class="chip">${ic('map-pin')}${p.cidade}</span>` : ''}</div>
    <p class="visto${atrasada(p) ? ' atrasado' : ''}">Visto <b>${ha(p.visto)}</b>${p.lembrar ? ` · lembrar a cada ${p.lembrar} dias` : ''}</p>
    <div class="acoes"><button class="botao" data-aviso="Anota o encontro de hoje (com lugar, se quiser)">${ic('handshake')}Nos vimos</button><button class="botao secundario" data-aviso="Abre a edição: só o nome é obrigatório">Editar</button></div></div></div>
    <div class="bloco"><div class="rot">Gostos e restrições</div>${p.gostos || '<span class="suave">Nada anotado.</span>'}</div>
    <div class="bloco"><div class="rot">Presentes</div><div class="linha-l">${ic('lightbulb')}<span><b>Livro de receitas</b><small>ideia</small></span><span></span></div><div class="linha-l">${ic('gift')}<span><b>Vaso de cerâmica</b><small>dei em 14 dez 2025</small></span><span></span></div></div>
    <div class="bloco"><div class="rot">Ligações</div><div class="chips"><span class="chip">namora Caio</span><span class="chip">amiga de Júlia</span></div></div>
    <div class="bloco"><div class="rot">Linha do tempo</div>${[['wine', 'Jantar no Bar Esquina', '28 nov · Agenda'], ['book-open', 'Citada no diário', '28 nov · "rimos muito"'], ['wallet', 'Te deve R$ 62', '28 nov · Finanças'], ['map-pin', 'Café Aurora', '3 out · Lugares'], ['clapperboard', 'Indicou um filme', '12 set · tarefa']].map(([i, t, s]) => `<div class="linha-l">${ic(i)}<span><b>${t}</b><small>${s}</small></span><span></span></div>`).join('')}</div>`);
}
CLIQUES.push(t => {
  const p = t.closest('[data-pessoa]'); if (p) { ficha(pessoa(p.dataset.pessoa)); return true; }
  const f = t.closest('[data-fonte]'); if (f) { E.fonte = f.dataset.fonte; render(); return true; }
});
window.PAGINA = { titulo: 'Pessoas', novo: '+ Pessoa', abas: [['mural', 'Pessoas'], ['aniversarios', 'Aniversários'], ['arvore', 'Árvore'], ['importar', 'Importar']],
  criar: () => abrir('Quem é?', `<label class="campo-t">Nome<input autofocus placeholder="Só o nome já basta"></label><div class="acoes"><button class="botao" data-aviso="Entra no mural; o resto você completa depois">Guardar</button><button class="botao secundario">Foto, aniversário, grupo…</button></div>`) };
