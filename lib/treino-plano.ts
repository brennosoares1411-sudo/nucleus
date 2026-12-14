// Treino da etapa 5: rotinas do Hevy (ler e gravar), plano ABC nos dias escolhidos, substitutos sem IA,
// progressão de carga sugerida, metas de séries por músculo e os aparelhos da academia.
// Sem alias: roda no aparelho, no servidor e no teste (node lib/treino-plano.check.ts).
import { ZONAS, zonaDe, type Zona } from './treino.ts'

// ---------- Rotinas (espelho do Hevy) ----------
export type SerieRot = { tipo: string; peso_kg: number | null; reps: number | null; reps_min?: number | null; reps_max?: number | null; dist_m?: number | null; seg?: number | null }
export type ExRot = { template_id: string; nome: string; descanso_s: number | null; nota: string | null; superset: number | null; series: SerieRot[] }
export type Rotina = { id: string; titulo: string; pasta: string | null; exercicios: ExRot[] }

type HevySet = { type?: string; weight_kg?: number | null; reps?: number | null; rep_range?: { start?: number | null; end?: number | null } | null; distance_meters?: number | null; duration_seconds?: number | null }
export type HevyRotina = { id: string; title?: string; folder_id?: number | null; updated_at?: string; exercises?: { index?: number; title?: string; exercise_template_id?: string; rest_seconds?: number | null; notes?: string | null; superset_id?: number | null; sets?: HevySet[] }[] }

const n = (v: unknown) => v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v)

/** Rotina do Hevy → o formato do Nucleus (o mesmo que vai para a coluna `exercicios`). */
export function lerRotinaHevy(r: HevyRotina, pastas: Map<number, string> = new Map()) {
  const exercicios: ExRot[] = [...(r.exercises ?? [])].sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).map(e => ({
    template_id: e.exercise_template_id ?? '', nome: e.title?.trim() || 'Exercício', descanso_s: n(e.rest_seconds), nota: e.notes?.trim() || null, superset: n(e.superset_id),
    series: (e.sets ?? []).map(s => ({
      tipo: s.type ?? 'normal', peso_kg: n(s.weight_kg), reps: n(s.reps) ?? n(s.rep_range?.end) ?? n(s.rep_range?.start),
      ...(s.rep_range ? { reps_min: n(s.rep_range.start), reps_max: n(s.rep_range.end) } : {}),
      ...(s.distance_meters != null ? { dist_m: n(s.distance_meters) } : {}), ...(s.duration_seconds != null ? { seg: n(s.duration_seconds) } : {}),
    })),
  })).filter(e => e.template_id)
  return { hevy_id: r.id, titulo: r.title?.trim() || 'Rotina', pasta: r.folder_id != null ? pastas.get(r.folder_id) ?? null : null, exercicios, atualizado_em: r.updated_at ?? null }
}

/** O corpo do PUT /routines/{id}. Só manda os campos que o Hevy aceita; a faixa de repetições volta se veio de lá. */
export function rotinaParaHevy(r: { titulo: string; exercicios: ExRot[] }) {
  return {
    routine: {
      title: r.titulo.trim().slice(0, 100) || 'Rotina', notes: null,
      exercises: r.exercicios.filter(e => e.template_id && e.series.length).map(e => ({
        exercise_template_id: e.template_id, superset_id: e.superset, rest_seconds: e.descanso_s, notes: e.nota,
        sets: e.series.map(s => ({
          type: ['normal', 'warmup', 'dropset', 'failure'].includes(s.tipo) ? s.tipo : 'normal',
          weight_kg: s.peso_kg, reps: s.reps, distance_meters: s.dist_m ?? null, duration_seconds: s.seg ?? null,
          ...(s.reps_min != null || s.reps_max != null ? { rep_range: { start: s.reps_min ?? s.reps, end: s.reps_max ?? s.reps } } : {}),
        })),
      })),
    },
  }
}

/** Limpa uma rotina que veio do aparelho antes de gravar. */
export function validarRotina(r: unknown): { titulo: string; exercicios: ExRot[] } {
  const o = (r ?? {}) as Partial<Rotina>
  const lim = (v: unknown, min: number, max: number) => { const x = n(v); return x == null ? null : Math.min(max, Math.max(min, x)) }
  const t = (v: unknown, max: number) => typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null
  return {
    titulo: t(o.titulo, 100) ?? 'Rotina',
    exercicios: (Array.isArray(o.exercicios) ? o.exercicios : []).slice(0, 40).map(e => ({
      template_id: t(e.template_id, 60) ?? '', nome: t(e.nome, 120) ?? 'Exercício', descanso_s: lim(e.descanso_s, 0, 900), nota: t(e.nota, 300), superset: lim(e.superset, 0, 20),
      series: (Array.isArray(e.series) ? e.series : []).slice(0, 20).map(s => ({
        tipo: ['normal', 'warmup', 'dropset', 'failure'].includes(s.tipo) ? s.tipo : 'normal', peso_kg: lim(s.peso_kg, 0, 700), reps: lim(s.reps, 0, 200),
        ...(s.reps_min != null ? { reps_min: lim(s.reps_min, 0, 200) } : {}), ...(s.reps_max != null ? { reps_max: lim(s.reps_max, 0, 200) } : {}),
        ...(s.dist_m != null ? { dist_m: lim(s.dist_m, 0, 100000) } : {}), ...(s.seg != null ? { seg: lim(s.seg, 0, 36000) } : {}),
      })),
    })).filter(e => e.template_id && e.series.length),
  }
}

// ---------- Plano ABC ----------
export const LETRAS = ['A', 'B', 'C'] as const
export type Letra = typeof LETRAS[number]
/** dias: 0 = domingo … 6 = sábado. letras: id do Hevy de cada rotina. hora: minutos desde 00:00 para a Agenda (null = dia todo). */
export type PlanoTreino = { dias: number[]; letras: Partial<Record<Letra, string>>; hora: number | null }
export const PLANO_PADRAO: PlanoTreino = { dias: [1, 2, 4, 5], letras: {}, hora: null }
export const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim()
/** "Treino A · Peito", "A - Peito", "(B) Costas", "Dia C" → a letra. */
export function letraDoTitulo(t: string): Letra | null {
  const m = norm(t).match(/(?:^|treino\s*|dia\s*|rotina\s*|\()([abc])(?=$|[\s·:\-–—)|/])/)
  return m ? (m[1].toUpperCase() as Letra) : null
}
/** Primeira sugestão: a rotina cujo título tem a letra. */
export function adivinharLetras(rotinas: { id: string; titulo: string }[]): Partial<Record<Letra, string>> {
  const r: Partial<Record<Letra, string>> = {}
  for (const x of rotinas) { const l = letraDoTitulo(x.titulo); if (l && !r[l]) r[l] = x.id }
  return r
}
/** Letra de um treino feito: pelo título da rotina (o Hevy copia o título) ou pela letra no título. */
export function letraDoTreino(titulo: string, plano: PlanoTreino, rotinas: { id: string; titulo: string }[]): Letra | null {
  const t = norm(titulo)
  for (const l of LETRAS) { const r = rotinas.find(x => x.id === plano.letras[l]); if (r && norm(r.titulo) === t) return l }
  const l = letraDoTitulo(titulo)
  return l && plano.letras[l] ? l : null
}

const dt = (d: string) => new Date(`${d}T12:00:00Z`)
export const somarDia = (d: string, k: number) => { const x = dt(d); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10) }
export const diaSemana = (d: string) => dt(d).getUTCDay()

export type DiaPlanejado = { data: string; letra: Letra; rotina: string | null; feito: boolean }
/**
 * Próximos treinos: A → B → C → A… nos dias escolhidos, continuando do último treino feito com letra.
 * Treino feito hoje conta como o de hoje (aparece como feito e o próximo vai para o dia seguinte de treino).
 */
export function proximosTreinos(hoje: string, plano: PlanoTreino, rotinas: { id: string; titulo: string }[], feitos: { dia: string; titulo: string }[], dias = 21): DiaPlanejado[] {
  if (!plano.dias.length || !LETRAS.some(l => plano.letras[l])) return []
  const ordem = LETRAS.filter(l => plano.letras[l])
  const comLetra = feitos.filter(f => f.dia <= hoje).map(f => ({ ...f, letra: letraDoTreino(f.titulo, plano, rotinas) })).filter(f => f.letra).sort((a, b) => b.dia.localeCompare(a.dia))
  const ultimo = comLetra[0]
  let i = ultimo ? (ordem.indexOf(ultimo.letra!) + 1) % ordem.length : 0
  const saida: DiaPlanejado[] = []
  const hojeFeito = comLetra.find(f => f.dia === hoje)
  if (hojeFeito) saida.push({ data: hoje, letra: hojeFeito.letra!, rotina: plano.letras[hojeFeito.letra!] ?? null, feito: true })
  for (let k = hojeFeito ? 1 : 0; k < dias; k++) {
    const d = somarDia(hoje, k)
    if (!plano.dias.includes(diaSemana(d))) continue
    const l = ordem[i]; i = (i + 1) % ordem.length
    saida.push({ data: d, letra: l, rotina: plano.letras[l] ?? null, feito: false })
  }
  return saida
}

// ---------- Aparelhos da academia ----------
export type Modelo3D = 'banco' | 'rack' | 'smith' | 'maquina' | 'legpress' | 'polia' | 'halteres' | 'barra' | 'colchonete' | 'esteira' | 'bike'
export type Aparelho = { key: string; nome: string; modelo: Modelo3D; re: RegExp }
// Ordem importa: o primeiro que casa com o nome do exercício leva. Nomes do Hevy (inglês) e nomes próprios em português.
export const APARELHOS: Aparelho[] = [
  { key: 'smith', nome: 'Smith', modelo: 'smith', re: /smith/ },
  { key: 'legpress', nome: 'Leg press', modelo: 'legpress', re: /leg press|leg-press/ },
  { key: 'hack', nome: 'Hack', modelo: 'legpress', re: /hack squat|\bhack\b/ },
  { key: 'extensora', nome: 'Cadeira extensora', modelo: 'maquina', re: /leg extension|extensora/ },
  { key: 'flexora', nome: 'Mesa flexora', modelo: 'maquina', re: /leg curl|flexora/ },
  { key: 'adutora', nome: 'Adutora e abdutora', modelo: 'maquina', re: /hip adduction|hip abduction|adutora|abdutora/ },
  { key: 'panturrilha', nome: 'Panturrilha', modelo: 'maquina', re: /calf|panturrilha|gemeos/ },
  { key: 'puxador', nome: 'Puxador', modelo: 'polia', re: /pulldown|pull down|puxada|puxador/ },
  { key: 'remada', nome: 'Remada sentada', modelo: 'maquina', re: /seated (cable )?row|row \(machine\)|remada sentada|remada (na )?maquina|t bar|low row/ },
  { key: 'peckdeck', nome: 'Peck deck', modelo: 'maquina', re: /pec deck|butterfly|chest fly \(machine\)|rear delt.*machine|reverse fly \(machine\)|crucifixo (na )?maquina|voador/ },
  { key: 'supino-maq', nome: 'Supino máquina', modelo: 'maquina', re: /(chest|bench) press \(machine\)|supino (na )?maquina/ },
  { key: 'ombro-maq', nome: 'Desenvolvimento máquina', modelo: 'maquina', re: /shoulder press \(machine\)|desenvolvimento (na )?maquina/ },
  { key: 'gluteo', nome: 'Glúteo e hip thrust', modelo: 'banco', re: /hip thrust|glute|gluteo/ },
  { key: 'polia', nome: 'Polia (crossover)', modelo: 'polia', re: /cable|crossover|polia|pushdown|face pull|corda/ },
  { key: 'barra-fixa', nome: 'Barra fixa e paralelas', modelo: 'barra', re: /pull up|chin up|\bdip|barra fixa|paralela|graviton|assisted/ },
  { key: 'abdominal', nome: 'Colchonete (abdômen)', modelo: 'colchonete', re: /crunch|plank|sit up|leg raise|knee raise|abdominal|prancha|russian twist|ab wheel|dead bug/ },
  { key: 'esteira', nome: 'Esteira', modelo: 'esteira', re: /treadmill|running|walking|esteira|corrida|caminhada/ },
  { key: 'bike', nome: 'Bicicleta e elíptico', modelo: 'bike', re: /cycling|bike|bicicleta|elliptical|eliptico|spinning|rowing machine|remo ergometro/ },
  { key: 'halteres', nome: 'Halteres', modelo: 'halteres', re: /dumbbell|halter|kettlebell/ },
  { key: 'supino', nome: 'Banco de supino', modelo: 'banco', re: /bench press|supino/ },
  { key: 'rack', nome: 'Rack e barra livre', modelo: 'rack', re: /squat|agachamento|deadlift|levantamento terra|barbell|\bbarra\b|overhead press|military|good morning|stiff|rdl/ },
  { key: 'maquinas', nome: 'Outras máquinas', modelo: 'maquina', re: /\(machine\)|maquina/ },
]
export const aparelhoDe = (nome: string) => { const t = norm(nome); return APARELHOS.find(a => a.re.test(t))?.key ?? null }

export type Equip = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'smith' | 'bodyweight' | 'kettlebell' | 'band' | 'outro'
/** Equipamento do exercício: o campo do Hevy, se veio; senão, o que está entre parênteses no nome ("Bench Press (Barbell)"). */
export function equipDe(m: { nome: string; equipamento?: string | null }): Equip {
  const e = (m.equipamento ?? '').toLowerCase(), t = norm(m.nome)
  if (/smith/.test(t)) return 'smith'
  if (e === 'barbell' || /\(barbell\)/.test(t)) return 'barbell'
  if (e === 'dumbbell' || /\(dumbbell\)|halter/.test(t)) return 'dumbbell'
  if (e === 'kettlebell' || /kettlebell/.test(t)) return 'kettlebell'
  if (/\(cable\)|cable/.test(t)) return 'cable'
  if (e === 'machine' || /\(machine\)|maquina/.test(t)) return 'machine'
  if (e === 'resistance_band' || /\(band\)|elastico/.test(t)) return 'band'
  if (e === 'none' || /\(bodyweight\)|\(weighted\)|\(assisted\)|pull up|chin up|push up|dip|plank|crunch/.test(t)) return 'bodyweight'
  return 'outro'
}

/** Dá para fazer nesta academia? Aparelho específico precisa estar no inventário; peso livre precisa de halteres, barra ou polia. */
export function disponivel(m: { nome: string; equipamento?: string | null }, inventario: Set<string>): boolean {
  const a = aparelhoDe(m.nome)
  if (a && a !== 'maquinas') return inventario.has(a)
  const e = equipDe(m)
  if (e === 'bodyweight' || e === 'band' || e === 'outro') return true
  if (e === 'dumbbell' || e === 'kettlebell') return inventario.has('halteres')
  if (e === 'barbell') return inventario.has('rack') || inventario.has('supino')
  if (e === 'cable') return inventario.has('polia')
  if (e === 'smith') return inventario.has('smith')
  return inventario.has('maquinas')
}

// ---------- Substitutos (sem IA) ----------
export type ModeloEx = { template_id: string; nome: string; musculo: string | null; equipamento?: string | null }
export type Feito = { vezes: number; ultima: { peso_kg: number; reps: number } | null }
export type Substituto = ModeloEx & { vezes: number; ultima: Feito['ultima'] }
/** Mesmo músculo principal, aparelho disponível; primeiro os que você já fez (com a carga usada), depois os outros. */
export function substitutos(alvo: ModeloEx, catalogo: ModeloEx[], feitos: Map<string, Feito>, inventario: Set<string>, max = 8): Substituto[] {
  if (!alvo.musculo) return []
  const zona = zonaDe(alvo.musculo)
  return catalogo
    .filter(m => m.template_id !== alvo.template_id && m.musculo && (m.musculo === alvo.musculo || (zona && zonaDe(m.musculo) === zona && m.musculo !== 'full_body')) && disponivel(m, inventario))
    .map(m => ({ ...m, vezes: feitos.get(m.nome)?.vezes ?? 0, ultima: feitos.get(m.nome)?.ultima ?? null }))
    .sort((a, b) => b.vezes - a.vezes || Number(b.musculo === alvo.musculo) - Number(a.musculo === alvo.musculo) || a.nome.localeCompare(b.nome))
    .slice(0, max)
}

// ---------- Progressão sugerida ----------
export type Sugestao = { kg: number | null; reps: number | null; texto: string; sobe: boolean }
const kg = (x: number) => `${x.toLocaleString('pt-BR')} kg`
/**
 * A partir da última vez: se todas as séries de trabalho no peso mais alto bateram o topo das repetições, sobe a carga
 * (2 kg em halteres, 2,5 kg no resto); se ficou longe, mantém. Exercício sem peso: busca mais repetições.
 */
export function progressao(ultima: { peso_kg: number | null; reps: number | null }[] | null, alvo: { reps: number | null; reps_max?: number | null }, equip: Equip): Sugestao {
  const topo = alvo.reps_max ?? alvo.reps ?? 10
  const trabalho = (ultima ?? []).filter(s => s.reps != null)
  if (!trabalho.length) return { kg: null, reps: topo, texto: 'Primeira vez: comece leve e anote a carga.', sobe: false }
  const peso = Math.max(...trabalho.map(s => s.peso_kg ?? 0))
  const noPeso = trabalho.filter(s => (s.peso_kg ?? 0) === peso), menor = Math.min(...noPeso.map(s => s.reps!))
  if (!peso) return menor >= topo ? { kg: null, reps: topo + 2, texto: `Fez ${topo} em todas: tente ${topo + 2} repetições (ou ponha peso).`, sobe: true } : { kg: null, reps: topo, texto: `Busque ${topo} repetições em todas as séries.`, sobe: false }
  if (menor >= topo) { const passo = equip === 'dumbbell' || equip === 'kettlebell' ? 2 : 2.5, novo = Math.round((peso + passo) * 4) / 4; return { kg: novo, reps: alvo.reps ?? topo, texto: `Bateu ${topo} repetições com ${kg(peso)}: suba para ${kg(novo)}.`, sobe: true } }
  return { kg: peso, reps: topo, texto: `Mantenha ${kg(peso)} até fechar ${topo} repetições (última: ${noPeso.map(s => s.reps).join('/')}).`, sobe: false }
}

// ---------- Metas por músculo ----------
// Padrão da revisão: foco no superior sem largar perna (séries de trabalho por semana).
export const METAS_PADRAO: Record<Zona, number> = { peito: 12, costas: 14, ombros: 12, biceps: 8, triceps: 8, abdomen: 6, quadriceps: 10, posteriores: 8, gluteos: 6, panturrilha: 6 }
export type AvisoMeta = { zona: Zona; feito: number; meta: number; falta: number }
/** Músculos abaixo da meta da semana (a partir da quinta, ou quando já não dá para fechar com os treinos que faltam). */
export function avisosMetas(zonas: Record<Zona, number>, metas: Partial<Record<Zona, number>>): AvisoMeta[] {
  return ZONAS.map(z => ({ zona: z, feito: zonas[z] ?? 0, meta: metas[z] ?? METAS_PADRAO[z] })).filter(x => x.meta > 0 && x.feito < x.meta).map(x => ({ ...x, falta: x.meta - x.feito })).sort((a, b) => b.falta / b.meta - a.falta / a.meta)
}

// ---------- Troca só no treino do dia ----------
export type Troca = { data: string; de: string; para: { template_id: string; nome: string } }
/** Aplica as trocas de hoje à rotina (as de outros dias são ignoradas). */
export function comTrocas(exs: ExRot[], trocas: Troca[], hoje: string): (ExRot & { trocadoDe?: string })[] {
  const t = new Map(trocas.filter(x => x.data === hoje).map(x => [x.de, x.para]))
  return exs.map(e => { const p = t.get(e.template_id); return p ? { ...e, template_id: p.template_id, nome: p.nome, trocadoDe: e.nome } : e })
}

export type PrefTreinoPlano = { plano?: PlanoTreino; metas?: Partial<Record<Zona, number>>; aparelhos?: string[]; trocas?: Troca[] }
export const inventarioDe = (p: PrefTreinoPlano) => new Set(p.aparelhos ?? APARELHOS.map(a => a.key))

/** Plano em uso: o salvo; sem letras escolhidas ainda, adivinha pelos títulos das rotinas. */
export function planoEfetivo(p: PrefTreinoPlano, rotinas: { id: string; titulo: string }[]): PlanoTreino & { adivinhado: boolean } {
  const base = { ...PLANO_PADRAO, ...(p.plano ?? {}) }
  const temLetra = LETRAS.some(l => base.letras[l] && rotinas.some(r => r.id === base.letras[l]))
  return temLetra ? { ...base, adivinhado: false } : { ...base, letras: adivinharLetras(rotinas), adivinhado: true }
}
/** Título para a Agenda: o da rotina, com a letra na frente se ela já não estiver lá. */
export const tituloPlanejado = (letra: Letra, titulo: string | undefined) => !titulo ? `Treino ${letra}` : letraDoTitulo(titulo) === letra ? titulo : `${letra} · ${titulo}`
