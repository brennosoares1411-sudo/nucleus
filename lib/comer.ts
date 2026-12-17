// Guia gastronômico (camada "Comer" de Lugares), sem banco e sem tela: horário de funcionamento, distância,
// "onde comer agora", ranking de pratos e o gasto de comer fora casado com as Finanças.
// Sem imports com alias: o teste roda com `node lib/comer.check.ts`.

export const OCASIOES = ['Encontro', 'Sozinho', 'Grupo', 'Família', 'Trabalho', 'Rápido'] as const
export const COMIDA = new Set(['Restaurante', 'Bar', 'Café', 'Padaria', 'Lanchonete', 'Pizzaria', 'Sorveteria', 'Doceria', 'Hamburgueria'])
export const ehComer = (l: { tipo: string; pessoa_id?: string | null }, icones?: Map<string, string>) =>
  !l.pessoa_id && (COMIDA.has(l.tipo) || ['utensils', 'wine', 'coffee'].includes(icones?.get(l.tipo) ?? ''))

const sem = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()

// ---------- Horário (subconjunto do opening_hours do OpenStreetMap) ----------
// Entende: "24/7", "Mo-Fr 11:00-15:00,18:00-23:00; Sa,Su 12:00-16:00", "Tu-Su 18:00-02:00", "Mo off", "PH off" (feriado é ignorado).
const DIAS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
type Faixa = [number, number] // minutos desde 00:00; fim > 1440 passa da meia-noite
export type Horario = Map<number, Faixa[]> // 0 = segunda

export function lerHorario(txt: string | null | undefined): Horario | null {
  const t = (txt ?? '').trim()
  if (!t) return null
  const h: Horario = new Map()
  if (t === '24/7') { for (let d = 0; d < 7; d++) h.set(d, [[0, 1440]]); return h }
  for (const regra of t.split(';').map(s => s.trim()).filter(Boolean)) {
    const m = regra.match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?,?)+)\s+(.+)$/)
    if (!m) { if (/^PH\b/.test(regra)) continue; if (/^\d/.test(regra)) { const f = faixas(regra); if (!f) return null; for (let d = 0; d < 7; d++) h.set(d, f); continue } return null }
    const dias: number[] = []
    for (const p of m[1].split(',').filter(Boolean)) {
      const [a, b] = p.split('-').map(x => DIAS.indexOf(x))
      if (b == null) dias.push(a); else for (let d = a; ; d = (d + 1) % 7) { dias.push(d); if (d === b) break }
    }
    const f = m[2].trim() === 'off' || m[2].trim() === 'closed' ? [] : faixas(m[2])
    if (!f) return null
    for (const d of dias) h.set(d, f)
  }
  return h
}
function faixas(s: string): Faixa[] | null {
  const out: Faixa[] = []
  for (const p of s.split(',').map(x => x.trim())) {
    const m = p.match(/^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/)
    if (!m) return null
    const a = Number(m[1]) * 60 + Number(m[2]); let b = Number(m[3]) * 60 + Number(m[4])
    if (b <= a) b += 1440
    out.push([a, b])
  }
  return out
}

/** Aberto agora? `dia` 0 = segunda; `min` desde 00:00. Considera a faixa de ontem que passa da meia-noite. null = não sei. */
export function abertoAgora(h: Horario | null, dia: number, min: number): { aberto: boolean; ate?: number; abre?: number } | null {
  if (!h) return null
  const ontem = (dia + 6) % 7
  for (const [a, b] of h.get(ontem) ?? []) if (b > 1440 && min < b - 1440) return { aberto: true, ate: b - 1440 }
  const hoje = h.get(dia)
  if (!hoje) return h.size === 7 ? { aberto: false } : null
  for (const [a, b] of hoje) if (min >= a && min < b) return { aberto: true, ate: b % 1440 }
  const prox = hoje.map(f => f[0]).filter(a => a > min).sort((x, y) => x - y)[0]
  return { aberto: false, abre: prox }
}
export const hhmm = (m: number) => `${Math.floor(m / 60) % 24}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`

// ---------- Distância ----------
export function metros(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (b.lat - a.lat) * r
  return Math.round(Math.hypot(x, y) * 6371e3)
}
export const fmtDist = (m: number) => m < 1000 ? `${Math.round(m / 50) * 50 || 50} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',')} km`

// ---------- Onde comer agora ----------
export type LugarComer = { id: string; nome: string; tipo: string; lat: number | null; lng: number | null; preco: number | null; talheres?: number | null; cozinha?: string | null; horario?: string | null; ocasioes?: string[] | null }
export type FiltroAgora = { perto?: { lat: number; lng: number } | null; raio?: number; aberto?: boolean; precoMax?: number | null; vontade?: string | null; ocasiao?: string | null }

/** Lugares que servem agora, do melhor para o pior: aberto, talheres, perto. `visitas` conta quantas vezes você foi. */
export function ondeComerAgora<L extends LugarComer>(ls: L[], f: FiltroAgora, dia: number, min: number, visitas: Map<string, number> = new Map(), pratosCat: Map<string, string[]> = new Map()) {
  const vontade = f.vontade ? sem(f.vontade) : null
  return ls.map(l => {
    const dist = f.perto && l.lat != null && l.lng != null ? metros(f.perto, { lat: l.lat, lng: l.lng }) : null
    const ab = abertoAgora(lerHorario(l.horario), dia, min)
    return { l, dist, ab }
  }).filter(({ l, dist, ab }) =>
    (!f.perto || (dist != null && dist <= (f.raio ?? 3000)))
    && (!f.aberto || ab?.aberto !== false)
    && (f.precoMax == null || l.preco == null || l.preco <= f.precoMax)
    && (!f.ocasiao || (l.ocasioes ?? []).includes(f.ocasiao))
    && (!vontade || sem(`${l.cozinha ?? ''} ${l.tipo} ${l.nome} ${(pratosCat.get(l.id) ?? []).join(' ')}`).includes(vontade)))
    .map(x => ({ ...x, pontos: (x.ab?.aberto ? 2 : x.ab ? -3 : 0) + (x.l.talheres ?? 0) * 1.2 + Math.min(3, visitas.get(x.l.id) ?? 0) * .3 - (x.dist ?? 0) / 1500 }))
    .sort((a, b) => b.pontos - a.pontos)
}

// ---------- Ranking de pratos ----------
export type Prato = { id: string; lugar_id: string; nome: string; categoria: string | null; nota: number | null; veredito: 'sempre' | 'bom' | 'nunca'; preco: number | null; notas: string | null }
/** Top por categoria: nota, e "sempre peço" desempata. "Nunca mais" fica de fora. */
export function ranking(pratos: Prato[]) {
  const m = new Map<string, Prato[]>()
  for (const p of pratos) {
    if (!p.categoria || p.veredito === 'nunca') continue
    const c = p.categoria.trim().toLowerCase()
    m.set(c, [...m.get(c) ?? [], p])
  }
  const peso = (p: Prato) => (p.nota ?? 3) + (p.veredito === 'sempre' ? .5 : 0)
  return [...m].map(([categoria, ps]) => ({ categoria, pratos: ps.sort((a, b) => peso(b) - peso(a)).slice(0, 10) }))
    .sort((a, b) => b.pratos.length - a.pratos.length || a.categoria.localeCompare(b.categoria))
}

// ---------- Gasto com comer fora (das Finanças) ----------
const PALAVRAS_FRACAS = new Set(['bar', 'cafe', 'restaurante', 'padaria', 'lanchonete', 'pizzaria', 'do', 'da', 'de', 'dos', 'das', 'e', 'o', 'a'])
/** Chave do nome para achar no extrato: sem acento, sem palavras genéricas. Curta demais = não casa (evita falso positivo). */
export function chaveNome(nome: string) {
  const ps = sem(nome).split(' ').filter(p => p.length > 1 && !PALAVRAS_FRACAS.has(p))
  const k = ps.join(' ')
  return k.length >= 4 ? k : null
}
/** Compras do extrato que batem com cada lugar: total, quantas, ticket médio e a última. Só gastos (valor < 0). */
export function gastosPorLugar(lugares: { id: string; nome: string }[], trans: { descricao: string; valor: number; data: string }[]) {
  const chaves = lugares.map(l => ({ id: l.id, k: chaveNome(l.nome) })).filter((x): x is { id: string; k: string } => Boolean(x.k))
  const out = new Map<string, { total: number; n: number; medio: number; ultima: string }>()
  for (const t of trans) {
    if (t.valor >= 0) continue
    const d = ` ${sem(t.descricao)} `
    const achou = chaves.filter(c => d.includes(` ${c.k} `) || d.replace(/ /g, '').includes(c.k.replace(/ /g, '')))
    if (achou.length !== 1) continue // nenhum ou ambíguo
    const g = out.get(achou[0].id) ?? { total: 0, n: 0, medio: 0, ultima: '' }
    g.total += -t.valor; g.n++; g.medio = g.total / g.n; if (t.data > g.ultima) g.ultima = t.data
    out.set(achou[0].id, g)
  }
  return out
}
