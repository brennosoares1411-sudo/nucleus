// Presentes (aba de Pessoas), sem banco e sem tela: ocasiões que vêm aí, orçamento, armário por mês e o sorteio do amigo secreto.
// Sem imports com alias: o teste roda com `node lib/presentes.check.ts`.

export const STATUS = ['ideia', 'comprado', 'embrulhado', 'entregue'] as const
export type Status = typeof STATUS[number]
export const OCASIOES = ['Aniversário', 'Natal', 'Amigo secreto', 'Dia das mães', 'Dia dos pais', 'Namoro', 'Outro'] as const
export type PresenteL = { id: string; pessoa_id: string; nome: string; status: Status; ocasiao: string; para_data: string | null; dado_em: string | null; preco: number | null; direcao: 'dei' | 'recebi'; agradeci: boolean }

const somar = (d: string, n: number) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
const dias = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5)

/** Próxima data de um dia/mês (aaaa-mm-dd ou mm-dd) a partir de hoje. 29/02 cai em 28/02 nos anos sem. */
export function proxima(diaMes: string, hoje: string) {
  const md = diaMes.slice(-5), ano = Number(hoje.slice(0, 4))
  const em = (a: number) => { const d = `${a}-${md}`; return md === '02-29' && new Date(`${a}-02-29T12:00:00Z`).getUTCMonth() !== 1 ? `${a}-02-28` : d }
  return em(ano) >= hoje ? em(ano) : em(ano + 1)
}

export type Ocasiao = { data: string; faltam: number; ocasiao: string; pessoa_id: string | null; titulo: string }
/** O que vem aí nos próximos `janela` dias: aniversários das pessoas e o Natal. */
export function ocasioesProximas(pessoas: { id: string; nome: string; aniversario: string | null }[], hoje: string, janela = 60): Ocasiao[] {
  const out: Ocasiao[] = []
  for (const p of pessoas) if (p.aniversario) { const d = proxima(p.aniversario, hoje); out.push({ data: d, faltam: dias(hoje, d), ocasiao: 'Aniversário', pessoa_id: p.id, titulo: p.nome }) }
  const natal = proxima('12-25', hoje); out.push({ data: natal, faltam: dias(hoje, natal), ocasiao: 'Natal', pessoa_id: null, titulo: 'Natal' })
  return out.filter(o => o.faltam <= janela).sort((a, b) => a.faltam - b.faltam)
}

/** Para quem é a próxima ideia: o aniversário mais perto que ainda não tem presente comprado. */
export function sugerirPessoa(prox: Ocasiao[], presentes: PresenteL[]) {
  return prox.find(o => o.pessoa_id && !presentes.some(x => x.pessoa_id === o.pessoa_id && x.direcao === 'dei' && x.status !== 'ideia' && x.para_data != null && Math.abs(dias(x.para_data, o.data)) <= 30))?.pessoa_id ?? null
}

/** Data em que o presente conta: a de dar, a de entregue, ou nenhuma. */
export const quando = (x: Pick<PresenteL, 'para_data' | 'dado_em'>) => x.para_data ?? x.dado_em

/** Gasto do ano por ocasião: só o que você deu e já comprou (ideia não conta). */
export function gastoPorOcasiao(presentes: PresenteL[], ano: number) {
  const m = new Map<string, number>()
  for (const x of presentes) {
    const d = quando(x)
    if (x.direcao !== 'dei' || x.status === 'ideia' || x.preco == null || !d?.startsWith(String(ano))) continue
    m.set(x.ocasiao, (m.get(x.ocasiao) ?? 0) + Number(x.preco))
  }
  return m
}

/** Armário: 12 prateleiras a partir do mês atual; cada presente vai para o mês em que conta, os sem data para a prateleira "sem data". */
export function prateleiras<T extends Pick<PresenteL, 'para_data' | 'dado_em'>>(presentes: T[], hoje: string, aniversarioDe: (x: T) => string | null = () => null) {
  const meses = Array.from({ length: 12 }, (_, k) => { const d = new Date(`${hoje.slice(0, 7)}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + k); return d.toISOString().slice(0, 7) })
  const caixas = new Map<string, T[]>(meses.map(m => [m, []])), sem: T[] = []
  for (const x of presentes) {
    const d = quando(x) ?? (aniversarioDe(x) ? proxima(aniversarioDe(x)!, hoje) : null)
    const m = d?.slice(0, 7)
    if (m && caixas.has(m)) caixas.get(m)!.push(x); else if (!d || d >= hoje) sem.push(x)
  }
  return { meses: meses.map(m => ({ mes: m, caixas: caixas.get(m)! })), sem }
}

// ---------- Amigo secreto ----------
/** Sorteio em um único ciclo (ninguém tira a si mesmo, e não forma pares fechados): embaralha e cada um tira o seguinte. */
export function sortearAmigo<T>(ids: T[], aleatorio: () => number = Math.random): Map<T, T> {
  if (ids.length < 3) throw new Error('O amigo secreto precisa de pelo menos 3 pessoas.')
  if (new Set(ids).size !== ids.length) throw new Error('Tem participante repetido.')
  const a = [...ids]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(aleatorio() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return new Map(a.map((x, i) => [x, a[(i + 1) % a.length]]))
}
