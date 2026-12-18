// A letra inteira como um texto só: "# Refrão" (ou "Refrão:") começa um bloco.
// Um bloco com o mesmo nome de um anterior e sem letra repete aquele. Testado em lib/letra-texto.check.ts.
import type { TipoBloco } from './estudio.ts'

export type Secao = { nome: string; letra: string }
type Existente = { id: string; nome: string; tipo: string; repete_de: string | null; letra: string; ordem: number }

const NOMES_TIPO: [RegExp, TipoBloco][] = [
  [/^intro/, 'intro'], [/^verso|^verse/, 'verso'], [/^pre|^pré/, 'pre'], [/^refr[aã]o|^chorus|^coro/, 'refrao'], [/^ponte|^bridge/, 'ponte'],
  [/^hook/, 'hook'], [/^drop/, 'drop'], [/^instrumental|^solo|^interl/, 'instr'], [/^outro|^final|^fim/, 'outro'],
]
const norm = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ')
export function tipoPeloNome(nome: string): TipoBloco {
  const n = norm(nome)
  return NOMES_TIPO.find(([re]) => re.test(n))?.[1] ?? 'livre'
}

// "# Nome" sempre é título; "Nome:" sozinho na linha só quando o nome é de um tipo conhecido (Refrão:, Verso 2:, Ponte:)
const TITULO = /^\s*#+\s*(.{1,60}?)\s*$/
const TITULO_DOIS_PONTOS = /^\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\s-]{1,30}?\s*\d{0,2})\s*:\s*$/
export function tituloDe(linha: string): string | null {
  const a = TITULO.exec(linha)
  if (a && a[1]) return a[1]
  const b = TITULO_DOIS_PONTOS.exec(linha)
  return b && tipoPeloNome(b[1]) !== 'livre' ? b[1].trim() : null
}

/** Texto → seções. O que vem antes do primeiro título vira a seção "Letra". Linhas vazias das pontas saem. */
export function lerTexto(texto: string): Secao[] {
  const out: { nome: string; linhas: string[] }[] = []
  for (const l of texto.replace(/\r/g, '').split('\n')) {
    const t = tituloDe(l)
    if (t) out.push({ nome: t, linhas: [] })
    else if (out.length) out[out.length - 1].linhas.push(l.replace(/\s+$/, ''))
    else if (l.trim()) out.push({ nome: 'Letra', linhas: [l.replace(/\s+$/, '')] })
  }
  return out.map(s => {
    const ls = [...s.linhas]
    while (ls.length && !ls[0].trim()) ls.shift()
    while (ls.length && !ls[ls.length - 1].trim()) ls.pop()
    return { nome: s.nome.slice(0, 60), letra: ls.join('\n') }
  })
}

/** Blocos (em ordem) → texto. Bloco que repete outro aparece só com o título. */
export function paraTexto(blocos: Pick<Existente, 'nome' | 'repete_de' | 'letra' | 'ordem'>[]): string {
  return [...blocos].sort((a, b) => a.ordem - b.ordem).map(b => b.repete_de || !b.letra.trim() ? `# ${b.nome}` : `# ${b.nome}\n${b.letra}`).join('\n\n')
}

export type Plano = {
  manter: { id: string; nome: string; letra: string; ordem: number; repete_de: string | null }[]
  criar: { id: string; nome: string; tipo: TipoBloco; letra: string; ordem: number; repete_de: string | null }[]
  apagar: string[]
}

/**
 * Seções novas × blocos que existem → o que mudar. Primeiro casa pelo nome (na ordem); o que sobrar casa pela posição
 * (assim, renomear um título não perde compassos e energia). Seção vazia com o nome de uma anterior que tem letra: repete aquela.
 */
export function reconciliar(secoes: Secao[], existentes: Existente[], novoId: () => string): Plano {
  const ex = [...existentes].sort((a, b) => a.ordem - b.ordem)
  const usado = new Set<string>(), dono: (string | null)[] = secoes.map(() => null)
  secoes.forEach((s, i) => {
    const e = ex.find(x => !usado.has(x.id) && norm(x.nome) === norm(s.nome))
    if (e) { usado.add(e.id); dono[i] = e.id }
  })
  const sobra = ex.filter(x => !usado.has(x.id))
  secoes.forEach((_, i) => {
    if (dono[i]) return
    const e = sobra.shift()
    if (e) { usado.add(e.id); dono[i] = e.id }
  })
  const ids = dono.map(d => d ?? novoId())
  const original = new Map<string, string>() // nome → id da primeira seção com letra
  const plano: Plano = { manter: [], criar: [], apagar: ex.filter(x => !usado.has(x.id)).map(x => x.id) }
  secoes.forEach((s, i) => {
    const k = norm(s.nome)
    const repete_de = !s.letra.trim() && original.has(k) ? original.get(k)! : null
    if (s.letra.trim() && !original.has(k)) original.set(k, ids[i])
    if (dono[i]) plano.manter.push({ id: ids[i], nome: s.nome, letra: repete_de ? '' : s.letra, ordem: i, repete_de })
    else plano.criar.push({ id: ids[i], nome: s.nome, tipo: tipoPeloNome(s.nome), letra: s.letra, ordem: i, repete_de })
  })
  return plano
}

/** Começo rápido escrito como texto. */
export const TEXTO_PADRAO = '# Verso 1\n\n\n# Refrão\n\n\n# Verso 2\n\n\n# Refrão\n\n# Ponte\n\n\n# Refrão'
