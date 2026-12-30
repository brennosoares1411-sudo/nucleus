// Descobrir: receitas novas do TudoGostoso. Só contas e leitura de texto (sem rede), para a tela, o servidor e o teste.
// O app lê a vitrine quando você rola ou pergunta, guarda só o endereço, e a receita inteira só entra no caderno quando você manda.
export type Estimativa = { kcal: number; prot: number; min: number | null; fit: boolean; certo?: boolean } // certo: feita pelos ingredientes, não pelo nome
export type Novidade = { u: string; n: string; f: string; v: number; fit?: boolean; est?: Estimativa; motivo?: string } // u: "123-nome-da-receita"; f: "chave/arquivo.jpg"; v: avaliações

export const SITE = 'https://www.tudogostoso.com.br'
export const enderecoOk = (u: unknown): u is string => typeof u === 'string' && /^\d{1,9}-[a-z0-9-]{1,200}$/.test(u)
export const linkNovo = (u: string) => `${SITE}/receita/${u}.html`
export const deLink = (l: string | null) => l?.match(/tudogostoso\.com\.br\/receita\/(\d+)-/)?.[1] ?? null // o número identifica a receita
export const fotoNova = (f: string, pequena = false) => `https://static.itdg.com.br/images/${pequena ? '230-130' : '1200-675'}/${f}`

/** Vitrines do site: endereço, nome, páginas (15 receitas cada; o número é até onde a maioria ainda tem foto, medido em 30/12/2026) e em que filtros entram. */
export const VITRINES = ([
  ['1340-fitness', 'Fitness', 6, 'fit'], ['1337-light', 'Light', 7, 'fit'], ['1338-diet', 'Diet', 2, 'fit'], ['1325-light', 'Prato único light', 4, 'fit almoco'], ['1208-light', 'Carnes light', 2, 'fit almoco'], ['1309-light', 'Lanches light', 5, 'fit lanche'], ['1290-light', 'Sobremesas light', 5, 'fit doce'],
  ['1010-frango-galinha', 'Frango', 66, 'almoco'], ['1108-carne-moida', 'Carne moída', 30, 'almoco'], ['1006-bovina', 'Carne de boi', 103, 'almoco'], ['1050-porco', 'Porco', 45, 'almoco'], ['1020-peixes', 'Peixes', 126, 'almoco'], ['1147-tilapia', 'Tilápia', 14, ''], ['1021-salmao', 'Salmão', 24, ''], ['1211-sardinha', 'Sardinha', 6, ''], ['1015-camarao', 'Camarão', 41, 'almoco'],
  ['1030-macarrao', 'Macarrão', 178, 'almoco'], ['1231-lasanha', 'Lasanha', 85, ''], ['1054-arroz', 'Arroz', 76, 'almoco'], ['1173-risoto', 'Risoto', 27, 'almoco'], ['1168-feijao', 'Feijão', 21, ''], ['1177-lentilha', 'Lentilha', 4, ''], ['1220-batata', 'Batata', 33, ''], ['1174-berinjela', 'Berinjela', 21, ''], ['1175-brocolis', 'Brócolis', 23, ''], ['1025-saladas', 'Saladas', 33, 'almoco'],
  ['1184-sopa', 'Sopa', 22, 'almoco'], ['1219-caldo', 'Caldo', 26, ''], ['1099-estrogonofe', 'Estrogonofe', 7, 'almoco'], ['1315-escondidinho', 'Escondidinho', 17, 'almoco'], ['1314-yakisoba', 'Yakisoba', 5, ''], ['1322-feijoada', 'Feijoada', 3, ''], ['1111-churrasco', 'Churrasco', 6, ''], ['1053-cozidos-e-ensopados', 'Ensopados', 35, 'almoco'], ['1227-pizza', 'Pizza', 32, ''], ['1024-molhos', 'Molhos', 32, ''],
  ['1182-omelete', 'Omelete', 17, 'cafe'], ['1241-panqueca', 'Panqueca', 22, 'cafe'], ['1323-cuscuz', 'Cuscuz', 5, 'cafe'], ['1244-pao-de-queijo', 'Pão de queijo', 31, 'cafe lanche'], ['1051-paes', 'Pães', 188, 'cafe'], ['1250-vitamina', 'Vitamina', 4, 'cafe bebida'], ['1251-iogurte', 'Iogurte', 2, 'cafe'], ['1069-bolo-simples', 'Bolo simples', 25, 'cafe'], ['1070-bolo-de-banana', 'Bolo de banana', 42, 'cafe'],
  ['1047-sanduiches', 'Sanduíches', 16, 'lanche'], ['1205-hamburguer', 'Hambúrguer', 7, 'lanche'], ['1046-bolos-e-tortas-salgadas', 'Tortas salgadas', 157, 'lanche'], ['1324-quiche', 'Quiche', 7, 'lanche'], ['1045-salgadinhos', 'Salgadinhos', 57, 'lanche'], ['1052-petiscos', 'Petiscos', 28, 'lanche'], ['1056-pates', 'Patês', 43, ''], ['1049-biscoitos', 'Biscoitos', 85, 'lanche'], ['1305-cookie', 'Cookie', 8, 'lanche doce'],
  ['1067-bolo-de-chocolate', 'Bolo de chocolate', 54, 'doce'], ['1039-mousses', 'Mousses', 33, 'doce'], ['1040-pudins-flans', 'Pudins', 151, 'doce'], ['1055-paves', 'Pavês', 57, 'doce'], ['1041-sorvetes', 'Sorvetes', 26, 'doce'], ['1268-sobremesa-rapida', 'Sobremesa rápida', 9, 'doce'], ['1255-salada-de-frutas', 'Salada de frutas', 3, 'doce'],
  ['1513-vegetariana', 'Vegetarianas', 9, 'veg'], ['1514-vegana', 'Veganas', 6, 'veg'], ['1335-sem-gluten', 'Sem glúten', 1, 'sem'], ['1336-sem-lactose', 'Sem lactose', 2, 'sem'],
  ['1249-suco', 'Sucos', 10, 'bebida'], ['1036-drinks-e-coqueteis-nao-alcoolicos', 'Bebidas sem álcool', 14, 'bebida'], ['1034-drinks-e-coqueteis-alcoolicos', 'Drinques', 16, 'bebida'],
] as [string, string, number, string][]).map(([s, n, p, g]) => ({ s, n, p, g: g.split(' ').filter(Boolean) }))
export type Vitrine = (typeof VITRINES)[number]
export const GRUPOS: [string, string][] = [['tudo', 'Tudo'], ['almoco', 'Almoço e jantar'], ['cafe', 'Café da manhã'], ['lanche', 'Lanches'], ['doce', 'Doces'], ['veg', 'Sem carne'], ['sem', 'Sem glúten ou lactose'], ['bebida', 'Bebidas']]

/** As vitrines de um filtro. "Tudo" com fit vira as vitrines fit; com um grupo, o fit filtra pela conta da IA. */
export const vitrinesDe = (filtro: string, fit = false): Vitrine[] => {
  const uma = VITRINES.find(v => v.s === filtro)
  if (uma) return [uma]
  if (filtro === 'tudo') return fit ? VITRINES.filter(v => v.g.includes('fit')) : VITRINES.filter(v => v.g.length && !v.g.includes('bebida'))
  return VITRINES.filter(v => v.g.includes(filtro))
}
const sorte = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
const mdc = (a: number, b: number): number => b ? mdc(b, a % b) : a
/** A página da volta `r`: começa nas dez primeiras (as mais avaliadas) e salta, sem repetir nenhuma até acabar. */
export function pagina(v: Vitrine, r: number, semente: string): number | null {
  if (r >= v.p) return null
  const passo = [7, 5, 3, 2].find(x => mdc(x, v.p) === 1) ?? 1
  return (sorte(semente + v.s) % Math.min(v.p, 10) + r * passo) % v.p + 1
}
/** O lote do mural: duas páginas por vez, girando entre as vitrines numa ordem que muda com a semente. */
export function paginasDoLote(vs: Vitrine[], lote: number, semente: string): { paginas: [Vitrine, number][]; fim: boolean } {
  const ordem = [...vs].sort((a, b) => sorte(semente + a.s) - sorte(semente + b.s)), voltas = Math.max(0, ...vs.map(v => v.p))
  const todas = (k: number) => ordem.length ? { v: ordem[k % ordem.length], r: Math.floor(k / ordem.length) } : null
  const paginas: [Vitrine, number][] = []
  // As vitrines pequenas acabam antes: pula para a próxima que ainda tem página.
  let k = 0, pular = lote * 2
  for (; paginas.length < 2; k++) {
    const x = todas(k)
    if (!x || x.r >= voltas) return { paginas, fim: true }
    const p = pagina(x.v, x.r, semente)
    if (p == null) continue
    if (pular > 0) pular--; else paginas.push([x.v, p])
  }
  return { paginas, fim: false }
}

const NOMEADAS: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', ccedil: 'ç', Ccedil: 'Ç', ordm: 'º', ordf: 'ª', deg: '°', frac12: '½', frac14: '¼' }
const ACENTOS: Record<string, string> = { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', uml: '\u0308' }
export const semEntidades = (s: string) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&([a-z])(acute|grave|circ|tilde|uml);/gi, (_, l, a) => (l + ACENTOS[a.toLowerCase()]).normalize('NFC')).replace(/&(\w+);/g, (t, n) => NOMEADAS[n] ?? t)

/** As receitas de uma página de vitrine. Sem foto fica de fora: o mural é de fotos. */
export function lerVitrine(html: string, fit = false): Novidade[] {
  const ini = html.indexOf('news-card-listing'), vistos = new Set<string>()
  return html.slice(Math.max(0, ini)).split('<article').slice(1).flatMap(a => {
    const u = a.match(/\/receita\/(\d+-[a-z0-9-]+)\.html"/)?.[1], n = a.match(/\/receita\/[^>]*aria-label="([^"]+)"/)?.[1], f = a.match(/static\.itdg\.com\.br\/images\/\d+-\d+\/([\w-]+\/[\w.%-]+\.(?:jpe?g|png|webp))"/i)?.[1]
    if (!u || !n || !f || /placeholder/.test(f) || vistos.has(u)) return []
    vistos.add(u)
    return [{ u, n: semEntidades(n).trim().slice(0, 120), f, v: Number(a.match(/\((\d+)\s+avalia/)?.[1] ?? 0), ...(fit ? { fit: true } : {}) }]
  })
}

/** Confere os números que a IA devolveu; o que não faz sentido é descartado. */
export function estimativaOk(e: { kcal?: unknown; prot?: unknown; min?: unknown; fit?: unknown } | null | undefined): Estimativa | null {
  const kcal = Math.round(Number(e?.kcal)), prot = Math.round(Number(e?.prot)), min = Math.round(Number(e?.min))
  if (!(kcal >= 1 && kcal <= 2500) || !(prot >= 0 && prot <= 200) || prot * 4 > kcal * 1.15) return null
  return { kcal, prot, min: min >= 1 && min <= 1440 ? min : null, fit: e?.fit === true || e?.fit === 1 }
}
