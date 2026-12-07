'use server'
// Treino: lê do Hevy (a chave fica no servidor). Só o Treino com IA escreve: uma pasta de rotinas nova.
import { criarRotinasHevy, sincronizarHevy, temHevy } from '@/lib/hevy'
import { tentar, ok, usuario } from '@/lib/mundo-banco'
import { geminiJSON } from '@/lib/gemini'
import { hojeSP } from '@/lib/linguagem'
import { carregarTreino } from '@/lib/treino-dados'
import { NOME_ZONA, ZONAS } from '@/lib/treino'
import { lerPlano, montarPrompt, rotinaHevy, type Modelo, type Plano, type PrefTreino } from '@/lib/treino-ia'

export async function sincronizar() {
  return tentar<{ treinos: number; apagados: number }>(async () => {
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
    await supabase.from('preferencias').upsert({ user_id: userId, treino: pref })
    const dados = await carregarTreino(supabase, hojeSP().data, 4)
    const series = Object.fromEntries(ZONAS.map(z => [NOME_ZONA[z], dados.semanas.reduce((t, s) => t + s.zonas[z], 0)]))
    const hist = dados.exercicios.map(e => ({ exercicio: e.nome, vezes: e.vezes, peso_kg: e.recorde.peso_kg, reps: e.recorde.reps }))
    return { prompt: montarPrompt(pref, hist, series, cat) }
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

export async function mandarProHevy(plano: Plano): Promise<{ erro?: string; n?: number; pasta?: string }> {
  try {
    const { cat } = await catalogo()
    const limpo = lerPlano(plano, cat) // não confia no que veio do aparelho
    const tipos = new Map(cat.map(m => [m.template_id, m.tipo]))
    const h = hojeSP().data
    const pasta = `Nucleus · ${MESES[Number(h.slice(5, 7)) - 1]} ${h.slice(0, 4)}`
    return { n: await criarRotinasHevy(pasta, limpo.rotinas.map(r => rotinaHevy(r, tipos, null))), pasta }
  } catch (e) { return erro(e) }
}
