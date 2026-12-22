'use server'
// Mural: itens e a que cada um se liga. Imagens já reduzidas (WebP, 1600 px) no aparelho; vão para o bucket "mundo". Sem IA.
import { subirFoto, tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'
import { lerPagina } from '@/lib/mundo'
import { posicaoNova } from '@/lib/mural'

const FALTA = 'Falta rodar a migração 0045_mural.sql no Supabase.'
const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => {
  if (r.error) throw new Error(/mural_|does not exist|schema cache/.test(r.error.message) ? FALTA : r.error.message)
  return r.data as T
}
const corCerta = (c: unknown) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : null
const urlCerta = (u: unknown) => { try { const x = new URL(String(u ?? '').trim()); return /^https?:$/.test(x.protocol) ? x.toString().slice(0, 2000) : null } catch { return null } }

/** Título de um link (lido no servidor, até 5 s e 400 KB). */
async function previa(url: string) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Nucleus)', Accept: 'text/html' }, redirect: 'follow' })
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('html')) return null
    const html = (await r.text()).slice(0, 400_000)
    return texto(lerPagina(html).nome, 300)
  } catch { return null }
}

/** Um item se liga a uma música ("m:id"), a um projeto ("j:id") ou a um grupo com nome ("p:id"). Por baixo, a ligação mora na
 *  parede: a da música ou do projeto é achada aqui, ou criada na primeira vez. */
async function paredeDe(supabase: Awaited<ReturnType<typeof usuario>>['supabase'], ligar: unknown): Promise<string | null> {
  const [t, bruto] = [String(ligar ?? '')[0], String(ligar ?? '').slice(2)], id = uuidOuNull(bruto)
  if (!id) return null
  if (t === 'p') return id
  const campo = t === 'm' ? 'musica_id' : t === 'j' ? 'projeto_id' : null
  if (!campo) return null
  const tem = certo<{ id: string }[]>(await supabase.from('mural_paredes').select('id').eq(campo, id).order('ordem').limit(1))
  if (tem[0]) return tem[0].id
  const dono = await supabase.from(t === 'm' ? 'estudio_musicas' : 'estudio_projetos').select(t === 'm' ? 'nome:titulo' : 'nome').eq('id', id).single()
  if (dono.error) throw new Error('Não achei essa música ou projeto.')
  return certo<{ id: string }>(await supabase.from('mural_paredes').insert({ nome: texto((dono.data as unknown as { nome: string }).nome, 60) ?? 'Sem nome', [campo]: id, ordem: Date.now() % 1e9 }).select('id').single()).id
}
export async function ligarItemMural(id: string, ligar: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('mural_itens').update({ parede_id: await paredeDe(supabase, ligar) }).eq('id', uuidOuNull(id) ?? ''))
  })
}
export async function editarParede(id: string, d: { nome?: string; musica_id?: string | null; projeto_id?: string | null }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const m: Record<string, unknown> = {}
    if ('nome' in d) { m.nome = texto(d.nome, 60); if (!m.nome) throw new Error('Dê um nome à parede.') }
    if ('musica_id' in d) m.musica_id = uuidOuNull(d.musica_id)
    if ('projeto_id' in d) m.projeto_id = uuidOuNull(d.projeto_id)
    certo(await supabase.from('mural_paredes').update(m).eq('id', uuidOuNull(id) ?? ''))
  })
}
/** Apaga a parede; os itens dela ficam sem ligação. */
export async function apagarParede(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('mural_paredes').delete().eq('id', uuidOuNull(id) ?? ''))
  })
}

export type NovoItemMural = { ligar?: string; tipo: 'imagem' | 'frase' | 'cor' | 'link'; texto?: string | null; autor?: string | null; cor?: string | null
  url?: string | null; imagem?: string | null; paleta?: string[]; origem?: 'livros' | 'filmes' | null; origem_id?: string | null }

export async function novoItemMural(d: NovoItemMural) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const tipo = ['imagem', 'frase', 'cor', 'link'].includes(d.tipo) ? d.tipo : null
    if (!tipo) throw new Error('Tipo de item desconhecido.')
    const linha: Record<string, unknown> = { tipo, parede_id: await paredeDe(supabase, d.ligar), autor: texto(d.autor, 120), origem: d.origem === 'livros' || d.origem === 'filmes' ? d.origem : null, origem_id: uuidOuNull(d.origem_id) }
    if (tipo === 'frase') { linha.texto = texto(d.texto, 2000); if (!linha.texto) throw new Error('Escreva a frase.') }
    if (tipo === 'cor') { linha.cor = corCerta(d.cor); if (!linha.cor) throw new Error('Cor como #a1b2c3.') }
    if (tipo === 'link') { linha.url = urlCerta(d.url); if (!linha.url) throw new Error('Link inválido.'); linha.titulo = await previa(linha.url as string); linha.texto = texto(d.texto, 2000) }
    if (tipo === 'imagem') {
      if (typeof d.imagem !== 'string') throw new Error('Falta a imagem.')
      linha.imagem = await subirFoto(supabase, userId, d.imagem)
      linha.paleta = (d.paleta ?? []).map(corCerta).filter(Boolean).slice(0, 5)
      linha.texto = texto(d.texto, 2000)
    }
    const { count } = await supabase.from('mural_itens').select('id', { count: 'exact', head: true })
    Object.assign(linha, posicaoNova(count ?? 0), { z: (count ?? 0) + 1, largura: tipo === 'cor' ? 160 : tipo === 'frase' ? 280 : 240 })
    certo(await supabase.from('mural_itens').insert(linha))
  })
}

export async function editarItemMural(id: string, d: { texto?: string | null; autor?: string | null }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const m: Record<string, unknown> = {}
    if ('texto' in d) m.texto = texto(d.texto, 2000)
    if ('autor' in d) m.autor = texto(d.autor, 120)
    certo(await supabase.from('mural_itens').update(m).eq('id', uuidOuNull(id) ?? ''))
  })
}
export async function apagarItemMural(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const i = certo<{ imagem: string | null }>(await supabase.from('mural_itens').select('imagem').eq('id', uuidOuNull(id) ?? '').single())
    certo(await supabase.from('mural_itens').delete().eq('id', uuidOuNull(id) ?? ''))
    if (i.imagem) await supabase.storage.from('mundo').remove([i.imagem])
  })
}
