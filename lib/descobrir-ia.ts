// Descobrir, no servidor: lê as vitrines e a receita no TudoGostoso e pede ao Gemini a escolha e as contas. Ao Gemini vão só nomes
// de receita e de ingrediente e o pedido digitado. A IA escolhe por número numa lista real: não tem como inventar receita.
import { geminiJSON } from './gemini'
import { estimativaOk, lerVitrine, linkNovo, SITE, VITRINES, type Estimativa, type Novidade, type Vitrine } from './descobrir'
import { receitaDaPagina, type Rascunho } from './receitas-ia'

const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; Nucleus/1.0)', 'Accept-Language': 'pt-BR,pt;q=0.9' }
const DIA = 86400
async function ler(url: string) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(12000), next: { revalidate: DIA } }).catch(() => null)
  if (!r?.ok) throw new Error('O TudoGostoso não respondeu agora. Tente de novo daqui a pouco.')
  return r.text()
}
/** Várias páginas de uma vez; as que falharem ficam de fora, e só dá erro se nenhuma vier. */
export async function lerPaginas(paginas: [Vitrine, number][]): Promise<Novidade[]> {
  const r = await Promise.allSettled(paginas.map(async ([v, p]) => lerVitrine(await ler(`${SITE}/categorias/${v.s}?page=${p}`), v.g.includes('fit'))))
  if (r.length && r.every(x => x.status === 'rejected')) throw (r[0] as PromiseRejectedResult).reason
  // Intercala as páginas, para o mural não vir em blocos do mesmo assunto.
  const listas = r.flatMap(x => x.status === 'fulfilled' ? [x.value] : []), saida = new Map<string, Novidade>()
  for (let k = 0; k < 15; k++) for (const l of listas) if (l[k] && !saida.has(l[k].u)) saida.set(l[k].u, l[k])
  return [...saida.values()]
}
export async function lerNova(u: string): Promise<Rascunho> {
  const r = receitaDaPagina(await ler(linkNovo(u)), linkNovo(u))
  if (!r) throw new Error('Não consegui ler esta receita. Abra no site.')
  return { ...r, foto: r.foto && /^https:\/\//.test(r.foto) ? r.foto : null }
}

const REGRA = 'kcal e prot (gramas de proteína) de UMA porção normal; min = minutos até ficar pronta; fit = 1 só se a receita é leve de verdade (pouca fritura, açúcar e gordura) ou tem muita proteína para as calorias, senão 0. O nome "fit" sozinho não basta.'
/** Conta aproximada, só pelo nome. */
export async function estimarNomes(nomes: string[]): Promise<(Estimativa | null)[]> {
  const r = await geminiJSON<{ r?: unknown[][] }>([{ text: `Estime cada receita brasileira pelo nome: ${REGRA}
Responda só JSON, uma linha por receita, na ordem: {"r":[[número,kcal,prot,min,fit]]}.
${nomes.map((n, i) => `${i}: ${n}`).join('\n')}` }], 25000)
  const m = new Map((Array.isArray(r.r) ? r.r : []).filter(Array.isArray).map(x => [Number(x[0]), estimativaOk({ kcal: x[1], prot: x[2], min: x[3], fit: x[4] })]))
  return nomes.map((_, i) => m.get(i) ?? null)
}
/** Conta melhor, pelos ingredientes e porções. */
export async function estimarReceita(r: Rascunho): Promise<Estimativa | null> {
  if (!r.ingredientes.length) return null
  const e = estimativaOk(await geminiJSON<Record<string, unknown>>([{ text: `Some os ingredientes desta receita e divida pelas porções. ${REGRA}
Responda só JSON {"kcal":0,"prot":0,"min":0,"fit":0}.
${r.nome}. Rende ${r.porcoes ?? 'não informado: suponha'} porções.${r.tempo ? ` ${r.tempo} min.` : ''}
${r.ingredientes.map(i => `- ${[i.q, i.un === 'un' ? '' : i.un, i.nome].filter(Boolean).join(' ')}`).join('\n')}` }], 20000))
  return e && { ...e, min: r.tempo ?? e.min, certo: true }
}

export type Contexto = { casa: string[]; gosto: string[]; fora: (u: string) => boolean }
/** Procura no site como uma pessoa faria: escolhe as vitrines, lê algumas páginas e separa as que respondem ao pedido. */
export async function garimpar(pedido: string, conversa: string, c: Contexto, n: number): Promise<{ fala: string; itens: Novidade[] }> {
  const pessoa = [c.casa.length && `Tem em casa (os primeiros vencem antes): ${c.casa.join(', ')}.`, c.gosto.length && `Receitas de que gosta: ${c.gosto.join('; ')}.`].filter(Boolean).join('\n')
  const p1 = await geminiJSON<{ vitrines?: unknown[]; palavras?: unknown[] }>([{ text: `Uma pessoa procura receitas num site brasileiro. Escolha de 3 a 5 seções para olhar e até 6 palavras curtas que ajudariam a reconhecer, no NOME da receita, o que ela quer (ingredientes, tipo de prato, "fit", "air fryer").
${conversa}Pedido: ${pedido}
${pessoa}
Seções: ${VITRINES.map((v, i) => `${i} ${v.n}`).join(', ')}.
Responda só JSON {"vitrines":[números],"palavras":["…"]}.` }], 15000, .4)
  const vs = [...new Set((p1.vitrines ?? []).map(Number))].map(i => VITRINES[i]).filter(Boolean).slice(0, 5)
  if (!vs.length) throw new Error('Não entendi o pedido. Diga um ingrediente ou um tipo de prato.')
  // Três páginas de cada seção: a primeira (as mais avaliadas) e duas sorteadas entre as vinte primeiras, para variar.
  const sorteada = (v: Vitrine) => 1 + Math.floor(Math.random() * Math.min(v.p, 20))
  const achadas = (await lerPaginas(vs.flatMap(v => [...new Set([1, sorteada(v), sorteada(v)])].map((p): [Vitrine, number] => [v, p])))).filter(x => !c.fora(x.u))
  const limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const palavras = (p1.palavras ?? []).map(x => limpo(String(x))).filter(x => x.length > 2).slice(0, 6), pontos = (x: Novidade) => palavras.filter(w => limpo(x.n).includes(w)).length * 10 + Math.min(9, Math.log2(1 + x.v))
  const lista = achadas.map(x => [x, pontos(x)] as const).sort((a, b) => b[1] - a[1]).slice(0, 80).map(x => x[0])
  if (!lista.length) return { fala: 'Não achei nada novo para isso. Tente pedir de outro jeito.', itens: [] }
  const p2 = await geminiJSON<{ fala?: unknown; escolhas?: Record<string, unknown>[] }>([{ text: `Escolha até ${n} receitas DESTA LISTA para a pessoa, as que melhor atendem ao pedido, variadas entre si. Não escolha o que não atende: menos é melhor que errado.
${conversa}Pedido: ${pedido}
${pessoa}
Lista:
${lista.map((x, i) => `${i}: ${x.n}`).join('\n')}
Para cada escolhida, "motivo": uma frase curta e concreta, em português do Brasil, dizendo por que combina (sem elogio vazio). ${REGRA}
"fala": uma ou duas frases respondendo ao pedido; se a lista atendeu só em parte, diga.
Responda só JSON {"fala":"","escolhas":[{"i":0,"motivo":"","kcal":0,"prot":0,"min":0,"fit":0}]}.` }], 28000, .3)
  const itens = new Map<string, Novidade>()
  for (const e of Array.isArray(p2.escolhas) ? p2.escolhas : []) {
    const x = lista[Number(e?.i)]
    if (x && itens.size < n) itens.set(x.u, { ...x, motivo: typeof e.motivo === 'string' ? e.motivo.slice(0, 160) : undefined, est: estimativaOk(e) ?? undefined })
  }
  return { fala: typeof p2.fala === 'string' ? p2.fala.slice(0, 400) : '', itens: [...itens.values()] }
}

export type DoCaderno = { id: string; nome: string; tempo: number | null; ingredientes: string[] }
/** Escolhe, entre as receitas que a pessoa já tem, as que servem para uma refeição. Também por número: não inventa. */
export async function escolherDoCaderno(pedido: string, lista: DoCaderno[], c: Contexto, n: number): Promise<{ id: string; motivo: string }[]> {
  if (!lista.length) return []
  const r = await geminiJSON<{ escolhas?: Record<string, unknown>[] }>([{ text: `Escolha até ${n} receitas DESTA LISTA, que são do caderno da pessoa, para o pedido. Não escolha o que não atende: menos é melhor que errado.
Pedido: ${pedido}
${[c.casa.length && `Tem em casa (os primeiros vencem antes): ${c.casa.join(', ')}.`, c.gosto.length && `De que mais gosta: ${c.gosto.join('; ')}.`].filter(Boolean).join('\n')}
Lista:
${lista.map((x, i) => `${i}: ${x.nome}${x.tempo ? `, ${x.tempo} min` : ''}${x.ingredientes.length ? ` (${x.ingredientes.join(', ')})` : ''}`).join('\n')}
"motivo": uma frase bem curta e concreta, em português do Brasil, dizendo por que serve.
Responda só JSON {"escolhas":[{"i":0,"motivo":""}]}.` }], 25000, .5)
  const m = new Map<string, string>()
  for (const e of Array.isArray(r.escolhas) ? r.escolhas : []) { const x = lista[Number(e?.i)]; if (x && m.size < n) m.set(x.id, typeof e.motivo === 'string' ? e.motivo.slice(0, 120) : '') }
  return [...m].map(([id, motivo]) => ({ id, motivo }))
}
