'use server'
// Treino: lê do Hevy (a chave fica no servidor). Escreve no Hevy: rotinas editadas aqui e a pasta do Treino com IA.
import { revalidatePath } from 'next/cache'
import { criarTreinoHevy, criarRotinasHevy, gravarRotinaHevy, sincronizarHevy, sincronizarRotinas, temHevy } from '@/lib/hevy'
import { tentar, ok, usuario, dataOuNull } from '@/lib/mundo-banco'
import { geminiJSON } from '@/lib/gemini'
import { hojeSP } from '@/lib/linguagem'
import { carregarTreino } from '@/lib/treino-dados'
import { NOME_ZONA, ZONAS, zonaDe, type Zona } from '@/lib/treino'
import { APARELHOS, LETRAS, PLANO_PADRAO, disponivel, inventarioDe, letraDoTitulo, validarRotina, type Letra, type PlanoTreino, type PrefTreinoPlano, type Troca } from '@/lib/treino-plano'
import { lerPlano, montarPrompt, rotinaHevy, type Modelo, type Plano, type PrefTreino } from '@/lib/treino-ia'

export async function sincronizar() {
  return tentar<{ treinos: number; apagados: number; rotinas: number }>(async () => {
    const { supabase, userId } = await usuario()
    if (!temHevy()) throw new Error('Falta a chave do Hevy no servidor (HEVY_API_KEY). Veja TESTES.md, "Antes de testar".')
    return sincronizarHevy(supabase, userId)
  })
}

export type SerieDoTreino = { exercicio: string; ordem: number; serie: number; tipo: string; peso_kg: number | null; reps: number | null; dist_m: number | null; seg: number | null }
export async function detalheDoTreino(id: string) {
  return tentar<{ series: SerieDoTreino[] }>(async () => {
    const { supabase } = await usuario()
    const s = ok<SerieDoTreino[]>(await supabase.from('series_treino').select('exercicio, ordem, serie, tipo, peso_kg, reps, dist_m, seg').eq('treino_id', id).order('ordem').order('serie'))
    return { series: s.map(x => ({ ...x, peso_kg: x.peso_kg == null ? null : Number(x.peso_kg), dist_m: x.dist_m == null ? null : Number(x.dist_m) })) }
  })
}

// ---------- Treino com IA ----------
// O mesmo pedido vai ao Gemini e ao "Copiar prompt". Nada daqui revalida a página: é só conversa até mandar pro Hevy.

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const erro = (e: unknown) => ({ erro: (e as Error).message })

async function catalogo() {
  const { supabase, userId } = await usuario()
  const cat = ok<Modelo[]>(await supabase.from('hevy_exercicios').select('template_id, nome, tipo, musculo').order('nome'))
  if (!cat.length) throw new Error('Sincronize o Hevy primeiro (botão de atualizar no Treino).')
  return { supabase, userId, cat }
}

/** Salva as preferências (voltam preenchidas da próxima vez) e monta o pedido com histórico e catálogo. */
export async function montarPedido(pref: PrefTreino): Promise<{ erro?: string; prompt?: string }> {
  try {
    const { supabase, userId, cat } = await catalogo()
    await mudarPref(supabase, userId, pref)
    // Só exercícios que dá para fazer nos aparelhos marcados em Rotinas.
    const inv = inventarioDe(await lerPref(supabase))
    const { data: eqs } = await supabase.from('hevy_exercicios').select('template_id, equipamento')
    const eq = new Map((eqs ?? []).map(e => [e.template_id as string, e.equipamento as string | null]))
    const daqui = cat.filter(m => disponivel({ nome: m.nome, equipamento: eq.get(m.template_id) }, inv))
    const nomes = APARELHOS.filter(a => inv.has(a.key)).map(a => a.nome)
    const dados = await carregarTreino(supabase, hojeSP().data, 4)
    const series = Object.fromEntries(ZONAS.map(z => [NOME_ZONA[z], dados.semanas.reduce((t, s) => t + s.zonas[z], 0)]))
    const hist = dados.exercicios.map(e => ({ exercicio: e.nome, vezes: e.vezes, peso_kg: e.recorde.peso_kg, reps: e.recorde.reps }))
    return { prompt: montarPrompt(pref, hist, series, daqui.length ? daqui : cat, nomes) }
  } catch (e) { return erro(e) }
}

export async function gerarPlano(prompt: string, variar: boolean): Promise<{ erro?: string; plano?: Plano }> {
  try {
    const { cat } = await catalogo()
    return { plano: lerPlano(await geminiJSON<unknown>([{ text: prompt.slice(0, 200_000) }], 60_000, variar ? 0.9 : 0.4), cat) }
  } catch (e) { return erro(e) }
}

/** Resposta colada de outra IA (ChatGPT, Claude...) quando o Gemini falha. */
export async function lerRespostaColada(texto: string): Promise<{ erro?: string; plano?: Plano }> {
  try { const { cat } = await catalogo(); return { plano: lerPlano(texto.slice(0, 200_000), cat) } } catch (e) { return erro(e) }
}

export async function mandarProHevy(plano: Plano): Promise<{ erro?: string; n?: number; pasta?: string; letras?: string }> {
  try {
    const { supabase, userId, cat } = await catalogo()
    const limpo = lerPlano(plano, cat) // não confia no que veio do aparelho
    const tipos = new Map(cat.map(m => [m.template_id, m.tipo]))
    const h = hojeSP().data
    const pasta = `Nucleus · ${MESES[Number(h.slice(5, 7)) - 1]} ${h.slice(0, 4)}`
    const criadas = await criarRotinasHevy(pasta, limpo.rotinas.map(r => rotinaHevy(r, tipos, null)))
    // Traz as rotinas novas e liga A, B e C no plano pelos títulos ("Treino A · ...").
    let letras = ''
    try {
      await sincronizarRotinas(supabase, userId)
      const { data: rots } = await supabase.from('hevy_rotinas').select('hevy_id, titulo, pasta').eq('user_id', userId)
      const novas = new Map<Letra, string>()
      for (const c of criadas) {
        const l = letraDoTitulo(c.titulo)
        const id = c.id ?? (rots ?? []).find(r => r.pasta === pasta && r.titulo === c.titulo)?.hevy_id as string | undefined
        if (l && id && !novas.has(l)) novas.set(l, id)
      }
      if (novas.size) {
        const atual = await lerPref(supabase)
        await mudarPref(supabase, userId, { plano: { ...PLANO_PADRAO, ...(atual.plano ?? {}), letras: Object.fromEntries(novas) } })
        letras = [...novas.keys()].sort().join(', ')
      }
    } catch { /* as rotinas já estão no Hevy; "Sincronizar" traz depois */ }
    revalidatePath('/', 'layout')
    return { n: criadas.length, pasta, letras }
  } catch (e) { return erro(e) }
}

// ---------- Etapa 5: plano, rotinas, peso, metas, aparelhos e troca do dia ----------
type Banco = Awaited<ReturnType<typeof usuario>>['supabase']
/** preferencias.treino guarda as respostas do Treino com IA e, desde a etapa 5, plano, metas, aparelhos e trocas: sempre mesclar. */
async function mudarPref(supabase: Banco, userId: string, mudar: object) {
  const { data } = await supabase.from('preferencias').select('treino').maybeSingle()
  ok(await supabase.from('preferencias').upsert({ user_id: userId, treino: { ...((data?.treino as object | null) ?? {}), ...mudar } }))
}
const lerPref = async (supabase: Banco) => ((await supabase.from('preferencias').select('treino').maybeSingle()).data?.treino ?? {}) as PrefTreinoPlano

export async function salvarPlano(p: PlanoTreino) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const dias = [...new Set((p.dias ?? []).map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort()
    const letras = Object.fromEntries(LETRAS.filter(l => typeof p.letras?.[l] === 'string' && p.letras[l]).map(l => [l, String(p.letras[l]).slice(0, 60)]))
    const hora = p.hora == null || !(p.hora >= 0 && p.hora < 1440) ? null : Math.round(p.hora)
    await mudarPref(supabase, userId, { plano: { dias, letras, hora } })
  })
}
export async function salvarMetas(metas: Partial<Record<Zona, number>>) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    await mudarPref(supabase, userId, { metas: Object.fromEntries(ZONAS.map(z => [z, Math.max(0, Math.min(40, Math.round(Number(metas[z]) || 0)))])) })
  })
}
export async function salvarAparelhos(lista: string[]) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const validos = new Set(APARELHOS.map(a => a.key))
    await mudarPref(supabase, userId, { aparelhos: [...new Set(lista)].filter(k => validos.has(k)) })
  })
}
/** Troca um exercício só no treino de hoje (a rotina do Hevy não muda). Sem `para`, desfaz. */
export async function trocarHoje(de: string, para: { template_id: string; nome: string } | null) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const hoje = hojeSP().data, atual = (await lerPref(supabase)).trocas ?? []
    const trocas: Troca[] = atual.filter(t => t.data === hoje && t.de !== de)
    if (para) trocas.push({ data: hoje, de: String(de).slice(0, 60), para: { template_id: String(para.template_id).slice(0, 60), nome: String(para.nome).slice(0, 120) } })
    await mudarPref(supabase, userId, { trocas })
  })
}
/** Grava a rotina editada no Hevy. */
export async function salvarRotina(hevyId: string, rotina: unknown) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const r = validarRotina(rotina)
    if (!r.exercicios.length) throw new Error('A rotina precisa de pelo menos um exercício com uma série.')
    await gravarRotinaHevy(supabase, userId, String(hevyId).slice(0, 60), r)
  })
}
export async function registrarPeso(data: string, kg: number) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const d = dataOuNull(data), k = Number(String(kg).replace(',', '.'))
    if (!d) throw new Error('Data inválida.')
    if (!(k >= 20 && k <= 400)) throw new Error('Peso entre 20 e 400 kg.')
    ok(await supabase.from('peso_corporal').upsert({ user_id: userId, data: d, kg: Math.round(k * 10) / 10 }, { onConflict: 'user_id,data' }))
  })
}
export async function apagarPeso(id: string) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('peso_corporal').delete().eq('id', id)) })
}
/** "Sugira outros": o Gemini escolhe no catálogo (só nomes de exercícios vão para ele), entre os que dá para fazer na academia. */
export async function sugerirOutros(templateId: string): Promise<{ erro?: string; ids?: string[] }> {
  try {
    const { supabase } = await catalogo() // confere se já sincronizou
    const comEquip = ok<{ template_id: string; nome: string; musculo: string | null; equipamento: string | null }[]>(await supabase.from('hevy_exercicios').select('template_id, nome, musculo, equipamento'))
    const alvo = comEquip.find(m => m.template_id === templateId)
    if (!alvo) throw new Error('Exercício não encontrado no catálogo.')
    const inv = inventarioDe(await lerPref(supabase)), zona = zonaDe(alvo.musculo)
    const opcoes = comEquip.filter(m => m.template_id !== templateId && disponivel(m, inv) && (!zona || zonaDe(m.musculo) === zona)).slice(0, 150)
    if (!opcoes.length) throw new Error('Nenhuma opção para esse músculo com os aparelhos marcados.')
    const j = await geminiJSON<{ ids?: string[] }>([{ text: `Você é treinador de musculação. Preciso trocar o exercício "${alvo.nome}" (músculo: ${alvo.musculo ?? '?'}) por outros que trabalhem o mesmo músculo de forma parecida. Escolha até 5 desta lista, do melhor para o pior, e responda só JSON {"ids": ["template_id", ...]}.\n${opcoes.map(m => `${m.template_id} | ${m.nome}`).join('\n')}` }], 30_000, 0.3)
    const validos = new Set(opcoes.map(m => m.template_id))
    return { ids: (j.ids ?? []).filter(id => validos.has(id)).slice(0, 5) }
  } catch (e) { return erro(e) }
}

/** Fim do treino de hoje: manda as séries marcadas ao Hevy e já espelha de volta. */
export async function terminarTreino(t: { titulo: string; inicio: string; fim: string; exercicios: { template_id: string; series: { peso_kg: number | null; reps: number | null }[] }[] }) {
  return tentar<{ series: number }>(async () => {
    const { supabase, userId } = await usuario()
    if (!temHevy()) throw new Error('Ligue o Hevy primeiro (HEVY_API_KEY).')
    const num = (x: unknown) => { const n = Number(x); return Number.isFinite(n) && n >= 0 && n < 2000 ? Math.round(n * 100) / 100 : null }
    const exercicios = (Array.isArray(t.exercicios) ? t.exercicios : []).slice(0, 40).map(e => ({ template_id: String(e.template_id).slice(0, 60),
      series: (Array.isArray(e.series) ? e.series : []).slice(0, 30).map(s => ({ peso_kg: num(s.peso_kg), reps: num(s.reps) == null ? null : Math.round(num(s.reps)!) })) })).filter(e => e.series.length)
    const series = exercicios.reduce((n, e) => n + e.series.length, 0)
    if (!series) throw new Error('Marque pelo menos uma série.')
    const data = (x: string) => { const d = new Date(x); if (Number.isNaN(+d)) throw new Error('Hora inválida.'); return d.toISOString() }
    await criarTreinoHevy({ titulo: String(t.titulo), inicio: data(t.inicio), fim: data(t.fim), exercicios })
    await sincronizarHevy(supabase, userId).catch(() => null)
    return { series }
  })
}
