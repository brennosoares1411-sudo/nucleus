// Lê o TESTES.md e o transforma em passos para o roteiro de /testes. Sem estado nem banco: só texto.
export type Passo = { fase: number; n: number; texto: string; grupo: string | null }
export type Fase = { fase: number; titulo: string; intro: string[]; passos: Passo[] }

const ITEM = /^(\d+)\.\s+\[[ xX]\]\s+(.*)$/
const CAIXA = /^-\s+\[[ xX]\]\s+(.*)$/

export function lerTestes(md: string): Fase[] {
  const fases: Fase[] = []
  let atual: Fase | null = null, grupo: string | null = null, n = 0
  for (const bruta of md.split(/\r?\n/)) {
    const l = bruta.trim()
    const h = l.match(/^## (.*)$/)
    if (h) {
      const f = h[1].match(/^Fase (\d+):\s*(.*)$/)
      if (f) atual = { fase: Number(f[1]), titulo: f[2], intro: [], passos: [] }
      else if (/^Para buscar antes de testar/.test(h[1])) atual = { fase: 0, titulo: 'Preparação: o que juntar antes', intro: [], passos: [] }
      else atual = null
      if (atual) fases.push(atual)
      grupo = null; n = 0
      continue
    }
    if (!atual || !l) continue
    const it = l.match(ITEM)
    const cx = atual.fase === 0 ? l.match(CAIXA) : null
    if (it || cx) { n = it ? Number(it[1]) : n + 1; atual.passos.push({ fase: atual.fase, n, texto: (it ?? cx!)[it ? 2 : 1], grupo }); continue }
    if (/^Antes de testar/.test(l)) { atual.intro.push(l); grupo = 'Antes de testar'; continue }
    if (l.length < 90 && (/:$/.test(l) || /^Leva /.test(l))) { grupo = l.replace(/:$/, ''); continue }
    if (atual.fase === 0 && !l.startsWith('Lista única')) continue
  }
  return fases.filter(f => f.passos.length || f.intro.length)
}

export type Pedaco = { t: 'txt' | 'neg' | 'cod' | 'link'; v: string; href?: string }
const PADRAO = /\*\*(.+?)\*\*|`([^`]+)`|(https?:\/\/[^\s)`,]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:org|com|app)(?:\/[^\s)`,;]*)?)/gi

/** Negrito, código e links (com ou sem https://) de uma linha do TESTES.md. */
export function pedacos(s: string): Pedaco[] {
  const r: Pedaco[] = []
  let i = 0
  for (const m of s.matchAll(PADRAO)) {
    if (m.index! > i) r.push({ t: 'txt', v: s.slice(i, m.index) })
    if (m[1] != null) r.push({ t: 'neg', v: m[1] })
    else if (m[2] != null) r.push({ t: 'cod', v: m[2] })
    else r.push({ t: 'link', v: m[3].replace(/[.]+$/, ''), href: m[3].replace(/[.]+$/, '').replace(/^(?!https?:)/, 'https://') })
    i = m.index! + m[0].length
  }
  if (i < s.length) r.push({ t: 'txt', v: s.slice(i) })
  return r
}

export const TELAS_DA_FASE: Record<number, [string, string][]> = {
  0: [['Ajustes', '/ajustes']],
  1: [['Agenda e tarefas', '/']],
  2: [['Finanças', '/financas']],
  3: [['Casa', '/casa'], ['Receitas', '/receitas']],
  4: [['Guarda-roupa', '/guarda-roupa']],
  5: [['Diário', '/diario']],
  6: [['Pessoas', '/pessoas'], ['Lugares', '/lugares'], ['Wishlist', '/wishlist']],
  7: [['Filmes e séries', '/filmes'], ['Música', '/musica'], ['Livros', '/livros'], ['Treino', '/treino']],
  8: [['Agenda (tela inicial)', '/']],
  10: [['Agenda', '/'], ['Compras', '/compras']],
  11: [['Pessoas > Revisar', '/pessoas']],
  12: [['Estoque', '/compras?aba=estoque'], ['Receitas', '/receitas']],
  13: [['Casa', '/casa']],
  14: [['Treino', '/treino'], ['Agenda', '/']],
  15: [['Livros', '/livros'], ['Filmes e séries', '/filmes']],
  16: [['Música', '/musica']],
  17: [['Jogos', '/jogos']],
  18: [['Compras', '/compras'], ['Treino', '/treino'], ['Finanças', '/financas']],
  19: [['Agenda', '/'], ['Casa', '/casa'], ['Estoque', '/compras?aba=estoque'], ['Filmes e séries', '/filmes']],
  20: [['Música > Trocas', '/musica?aba=trocas']],
  21: [['Receitas', '/receitas'], ['Cardápio', '/receitas?aba=semana']],
  22: [['Wishlist', '/wishlist']],
  23: [['Contas e cartões', '/financas?aba=contas']],
  24: [['Painel', '/financas'], ['Transações', '/financas?aba=transacoes'], ['Cartão', '/financas?aba=cartao']],
  25: [['Livro do Diário', '/diario?aba=livro'], ['Contas e cartões', '/financas?aba=contas']],
  26: [['Montar treino', '/treino?aba=novo']],
  27: [['Contas e cartões', '/financas?aba=contas'], ['Painel', '/financas']],
  28: [['Contas e cartões', '/financas?aba=contas'], ['Diário', '/diario'], ['Pessoas', '/pessoas'], ['Lugares', '/lugares'], ['Ajustes', '/ajustes']],
  29: [['Ajustes', '/ajustes'], ['Compras', '/compras'], ['Diário', '/diario']],
  30: [['Painel', '/financas'], ['Transações', '/financas?aba=transacoes'], ['Contas e cartões', '/financas?aba=contas']],
  31: [['Resumo', '/financas'], ['Cartões', '/financas?aba=cartao'], ['Bancos', '/financas?aba=contas']],
  32: [['Cartões', '/financas?aba=cartao']],
  33: [['Finanças', '/financas']],
}
