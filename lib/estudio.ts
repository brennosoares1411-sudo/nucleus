// Estúdio (M2): regras puras da mesa e das etapas, sem banco. Testadas em lib/estudio.check.ts.

export const ETAPAS = ['Ideia', 'Composição', 'Beat/Arranjo', 'Gravação', 'Mix', 'Master', 'Pronta'] as const
export const ULTIMA = ETAPAS.length - 1

/** Lista-modelo do checklist (uma lista por etapa). Editável; isto é só o ponto de partida. */
export const MODELO_PADRAO: string[][] = [
  ['Gravar a ideia', 'Anotar tom e BPM'],
  ['Estrutura definida', 'Letra completa', 'Harmonia fechada'],
  ['Beat pronto', 'Arranjo completo', 'Exportar o beat'],
  ['Voz guia', 'Voz final', 'Dobras e backing vocals'],
  ['Volumes equilibrados', 'EQ e compressão', 'Efeitos', 'Bounce da mix'],
  ['Master final', 'Ouvir em fone, carro e celular', 'Capa'],
  [],
]

const limita = (k: number) => Math.max(0, Math.min(ULTIMA, Math.round(k)))

/** Normaliza a lista de etapas puladas: sem repetir, em ordem, e "Pronta" nunca é pulada. */
export function puladasValidas(p: unknown): number[] {
  if (!Array.isArray(p)) return []
  return [...new Set(p.map(Number).filter(k => Number.isInteger(k) && k >= 0 && k < ULTIMA))].sort((a, b) => a - b)
}

/** A etapa mais próxima de k que não está pulada (empate: a de cima). */
export function etapaValida(k: number, puladas: number[]): number {
  const alvo = limita(k)
  for (let d = 0; d <= ULTIMA; d++) {
    if (alvo + d <= ULTIMA && !puladas.includes(alvo + d)) return alvo + d
    if (alvo - d >= 0 && !puladas.includes(alvo - d)) return alvo - d
  }
  return ULTIMA
}

/** Fader: fração da altura (0 embaixo, 1 em cima) ↔ etapa. */
export const alturaDaEtapa = (k: number) => limita(k) / ULTIMA
export const etapaDaAltura = (frac: number, puladas: number[] = []) => etapaValida(Math.max(0, Math.min(1, frac)) * ULTIMA, puladas)

/** Próxima etapa não pulada depois de k (ou a própria k, se já for a última). */
export function proximaEtapa(k: number, puladas: number[]): number {
  for (let i = limita(k) + 1; i <= ULTIMA; i++) if (!puladas.includes(i)) return i
  return limita(k)
}

/** Pula (ou volta) uma etapa. Se a música está nela, sobe para a próxima. */
export function alternarPulada(puladas: number[], k: number, etapa: number): { puladas: number[]; etapa: number } {
  if (k < 0 || k >= ULTIMA) return { puladas, etapa }
  const nova = puladas.includes(k) ? puladas.filter(x => x !== k) : puladasValidas([...puladas, k])
  return { puladas: nova, etapa: etapaValida(etapa === k && nova.includes(k) ? k + 1 : etapa, nova) }
}

export type LinhaChecklist = { id: string; etapa: number; texto: string; feito: boolean; do_modelo: boolean }
export type ItemChecklist = { id: string | null; texto: string; feito: boolean; doModelo: boolean }

/** Itens de uma etapa: os do modelo (com o que foi marcado nesta música) e depois os extras só desta música. */
export function checklistDaEtapa(modelo: string[] | undefined, linhas: LinhaChecklist[], etapa: number): ItemChecklist[] {
  const daEtapa = linhas.filter(l => l.etapa === etapa)
  const base = (modelo ?? []).map(texto => {
    const l = daEtapa.find(x => x.do_modelo && x.texto === texto)
    return { id: l?.id ?? null, texto, feito: Boolean(l?.feito), doModelo: true }
  })
  const extras = daEtapa.filter(l => !l.do_modelo).map(l => ({ id: l.id, texto: l.texto, feito: l.feito, doModelo: false }))
  return [...base, ...extras]
}

export function progresso(itens: { feito: boolean }[]) {
  const feitos = itens.filter(i => i.feito).length, total = itens.length
  return { feitos, total, pct: total ? Math.round(feitos / total * 100) : 0, completo: total > 0 && feitos === total }
}

/** Modelo guardado nas preferências, conferido; sem nada guardado, o padrão. */
export function modeloDe(guardado: unknown): string[][] {
  if (!Array.isArray(guardado)) return MODELO_PADRAO
  return ETAPAS.map((_, k) => {
    const l = guardado[k]
    return Array.isArray(l) ? [...new Set(l.filter((t): t is string => typeof t === 'string').map(t => t.trim().slice(0, 200)).filter(Boolean))] : []
  })
}

// ---------- tom e BPM ----------
const NOTAS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
const PT = ['Dó', 'Dó♯', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Lá♭', 'Lá', 'Si♭', 'Si']
const EQUIV: Record<string, string> = { Db: 'C#', 'D#': 'Eb', Gb: 'F#', 'G#': 'Ab', 'A#': 'Bb', Cb: 'B', Fb: 'E', 'E#': 'F', 'B#': 'C' }
export const TONS = [...NOTAS, ...NOTAS.map(n => n + 'm')]

/** "am", "A min", "Bbm", "C#" → forma guardada ("Am", "Bbm", "C#"); fora disso, null. */
export function tomValido(t: unknown): string | null {
  if (typeof t !== 'string') return null
  const m = t.trim().replace('♯', '#').replace('♭', 'b').match(/^([a-gA-G])([#b]?)\s*(m|min|menor|-)?$/)
  if (!m) return null
  let n = m[1].toUpperCase() + m[2]
  n = EQUIV[n] ?? n
  return NOTAS.includes(n) ? n + (m[3] ? 'm' : '') : null
}
export function nomeTom(t: string | null): string {
  if (!t) return '—'
  const menor = t.endsWith('m'), i = NOTAS.indexOf(menor ? t.slice(0, -1) : t)
  return i < 0 ? t : `${PT[i]} ${menor ? 'menor' : 'maior'}`
}
export function bpmValido(b: unknown): number | null {
  const n = typeof b === 'string' ? Number(b.replace(',', '.')) : typeof b === 'number' ? b : NaN
  return Number.isFinite(n) && n >= 20 && n <= 300 ? Math.round(n * 10) / 10 : null
}

// ---------- a mesa ----------
export type ProjetoMesa = { id: string; nome: string; cor: string; ordem: number; criado_em: string }
export type MusicaMesa = { id: string; titulo: string; projeto_id: string | null; ordem: number; etapa: number; mexida_em: string }

/** Grupos da mesa: projetos em ordem (músicas pela ordem de faixa) e por fim "Sem projeto" (mexidas por último primeiro). */
export function gruposDaMesa<M extends MusicaMesa>(projetos: ProjetoMesa[], musicas: M[]) {
  const ps = [...projetos].sort((a, b) => a.ordem - b.ordem || a.criado_em.localeCompare(b.criado_em))
  const ids = new Set(ps.map(p => p.id))
  const grupos: { projeto: ProjetoMesa | null; musicas: M[] }[] = ps.map(p => ({
    projeto: p,
    musicas: musicas.filter(m => m.projeto_id === p.id).sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo, 'pt-BR')),
  }))
  const soltas = musicas.filter(m => !m.projeto_id || !ids.has(m.projeto_id)).sort((a, b) => b.mexida_em.localeCompare(a.mexida_em))
  if (soltas.length || !grupos.length) grupos.push({ projeto: null, musicas: soltas })
  return grupos
}

const SP = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
export const diaSP = (iso: string) => SP.format(new Date(iso))
export const mexidaHoje = (iso: string, hoje: string) => diaSP(iso) === hoje

/** "hoje", "ontem", "há 3 dias", "12/11". */
export function quando(iso: string, hoje: string) {
  const d = diaSP(iso), dias = Math.round((Date.parse(`${hoje}T12:00:00Z`) - Date.parse(`${d}T12:00:00Z`)) / 864e5)
  if (dias <= 0) return 'hoje'
  if (dias === 1) return 'ontem'
  if (dias < 7) return `há ${dias} dias`
  return `${d.slice(8, 10)}/${d.slice(5, 7)}`
}

/** Cores para projetos (a primeira é a do Estúdio). */
export const CORES_PROJETO = ['#ff4fb0', '#ffb51f', '#5b8cff', '#2dd2bf', '#d38bff', '#ff6d4d', '#34d27f', '#a0a0a8']

// ---------- estrutura (S2) ----------
export const TIPOS_BLOCO = {
  intro: ['Intro', '#a0a0a8'], verso: ['Verso', '#5b8cff'], pre: ['Pré-refrão', '#2dd2bf'], refrao: ['Refrão', '#ff4fb0'], ponte: ['Ponte', '#ffb51f'],
  hook: ['Hook', '#d38bff'], drop: ['Drop', '#ff4d5e'], instr: ['Instrumental', '#34d27f'], outro: ['Outro', '#a0a0a8'], livre: ['Outro nome', '#8e8e94'],
} as const satisfies Record<string, readonly [string, string]>
export type TipoBloco = keyof typeof TIPOS_BLOCO
export const ehTipoBloco = (t: unknown): t is TipoBloco => typeof t === 'string' && t in TIPOS_BLOCO

export type BlocoBase = { id: string; ordem: number; tipo: TipoBloco; nome: string; compassos: number; batidas: number; energia: number; repete_de: string | null; bpm: number | null; letra: string }

/** Segundos de um bloco: compassos × batidas no BPM (do bloco, senão da música). Sem BPM: null. */
export function duracaoBloco(b: Pick<BlocoBase, 'compassos' | 'batidas' | 'bpm'>, bpmMusica: number | null): number | null {
  const bpm = b.bpm ?? bpmMusica
  return bpm ? b.compassos * b.batidas * 60 / bpm : null
}
export const relogio = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

/** A letra que vale para o bloco: a dele ou, se repete outro, a do outro. */
export function letraDoBloco<B extends Pick<BlocoBase, 'id' | 'repete_de' | 'letra'>>(b: B, todos: B[]): string {
  return (b.repete_de && todos.find(x => x.id === b.repete_de && !x.repete_de)?.letra) ?? b.letra
}

/** Nome sugerido para um bloco novo do tipo: "Verso 2" se já há um verso. */
export function nomeNovo(tipo: TipoBloco, existentes: { tipo: string }[]) {
  const n = existentes.filter(b => b.tipo === tipo).length
  const base = TIPOS_BLOCO[tipo][0]
  return tipo === 'verso' || tipo === 'pre' || (tipo === 'ponte' && n) ? `${base} ${n + 1}` : base
}

/** Começo rápido: verso, refrão, verso, refrão (repete), ponte, refrão (repete). */
export const ESTRUTURA_PADRAO: { tipo: TipoBloco; nome: string; compassos: number; energia: number; repete?: number }[] = [
  { tipo: 'verso', nome: 'Verso 1', compassos: 8, energia: 2 },
  { tipo: 'refrao', nome: 'Refrão', compassos: 8, energia: 4 },
  { tipo: 'verso', nome: 'Verso 2', compassos: 8, energia: 2 },
  { tipo: 'refrao', nome: 'Refrão', compassos: 8, energia: 4, repete: 1 },
  { tipo: 'ponte', nome: 'Ponte', compassos: 4, energia: 3 },
  { tipo: 'refrao', nome: 'Refrão final', compassos: 8, energia: 5, repete: 1 },
]

// ---------- versões da letra (S2) ----------
export type FotoLetra = { id: string; nome: string; letra: string }[]

/** A letra inteira como uma foto (só blocos com letra própria). */
export const fotoDaLetra = (blocos: Pick<BlocoBase, 'id' | 'nome' | 'letra' | 'repete_de' | 'ordem'>[]): FotoLetra =>
  [...blocos].sort((a, b) => a.ordem - b.ordem).filter(b => !b.repete_de && b.letra.trim()).map(b => ({ id: b.id, nome: b.nome, letra: b.letra }))

/** Foto → texto corrido para comparar (sem a cifra). */
export const textoDaFoto = (f: FotoLetra) => f.map(b => `${b.nome.toUpperCase()}\n${b.letra.replace(/\[[^\]]*\]/g, '')}`).join('\n\n')
export const mesmaFoto = (a: FotoLetra, b: FotoLetra) => JSON.stringify(a) === JSON.stringify(b)

/** Uma sessão acaba depois de 10 min sem mexer na letra. */
export const SESSAO_MS = 10 * 60 * 1000
export const sessaoAcabou = (ultimaEdicao: string | null, agora = Date.now()) => Boolean(ultimaEdicao) && agora - Date.parse(ultimaEdicao!) >= SESSAO_MS

/** Automáticas com mais de 30 dias: fica só a última de cada dia. Devolve as que saem. Nomeadas nunca saem. */
export function versoesParaApagar(vs: { id: string; nome: string | null; criada_em: string }[], hoje: string): string[] {
  const limite = Date.parse(`${hoje}T12:00:00Z`) - 30 * 864e5
  const ultimaDoDia = new Map<string, { id: string; criada_em: string }>()
  const velhas = vs.filter(v => !v.nome && Date.parse(v.criada_em) < limite)
  for (const v of velhas) {
    const d = diaSP(v.criada_em), u = ultimaDoDia.get(d)
    if (!u || v.criada_em > u.criada_em) ultimaDoDia.set(d, v)
  }
  const ficam = new Set([...ultimaDoDia.values()].map(v => v.id))
  return velhas.filter(v => !ficam.has(v.id)).map(v => v.id)
}

// ---------- status, tipos de parte e projeto (0056) ----------
export const STATUS = { ideia: ['Ideia', '#ffd23f'], andamento: ['Em andamento', '#5b9dff'], concluida: ['Concluída', '#34d27f'], arquivada: ['Arquivada', '#a5a5ad'] } as const
export type StatusMusica = keyof typeof STATUS
/** Sem a migração 0056 não há status: vem da etapa antiga. */
export const statusDe = (m: { status?: unknown; etapa?: unknown }): StatusMusica => typeof m.status === 'string' && Object.hasOwn(STATUS, m.status) ? m.status as StatusMusica : !Number(m.etapa) ? 'ideia' : Number(m.etapa) >= ULTIMA ? 'concluida' : 'andamento'
export const estrelasCertas = (v: unknown) => Math.max(0, Math.min(5, Math.round(Number(v)) || 0))
export const COR_PARTE: Record<TipoBloco, string> = { intro: '#b9c2cf', verso: '#7cc4ff', pre: '#c9a6ff', refrao: '#ff9ac9', ponte: '#ffd166', hook: '#ffb38a', drop: '#ff8f8f', instr: '#8fe0d8', outro: '#9fe0b8', livre: '#d8d2c4' }
export const TIPOS_PROJETO = ['EP', 'Álbum', 'Single', 'Pasta'] as const
/** Caminho de um projeto do FL Studio ou do Ableton no computador. */
export const caminhoDaw = (v: unknown): string | null => { const c = String(v ?? '').trim().replace(/^"|"$/g, ''); return /\.(flp|als)$/i.test(c) && c.length <= 2000 && !/^https?:/i.test(c) ? c : null }
