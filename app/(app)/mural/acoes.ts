'use server'
// Mural: o canvas grava só o que mudou na tela (peças e setas). Imagens já reduzidas (WebP, 1600 px) no aparelho; vão para o bucket "mundo". Sem IA.
import { subirFoto, tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'
import { lerPagina } from '@/lib/mundo'
import { ehId, pecaValida, posicaoNova, type Diferenca } from '@/lib/mural'
import { lerLinkRef } from '@/lib/estudio-refs'

const FALTA = 'Falta rodar a migração 0045_mural.sql no Supabase.'
const FALTA_56 = 'Falta rodar a migração 0056_estudio_lyra_aula.sql no Supabase.'
const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => {
  if (r.error) throw new Error(/altura|dados|mural_setas|_check/.test(r.error.message) ? FALTA_56 : /mural_|does not exist|schema cache/.test(r.error.message) ? FALTA : r.error.message)
  return r.data as T
}
type Banco = Awaited<ReturnType<typeof usuario>>['supabase']
const corCerta = (c: unknown) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : null
const urlCerta = (u: unknown) => { try { const x = new URL(String(u ?? '').trim()); return /^https?:$/.test(x.protocol) ? x.toString().slice(0, 2000) : null } catch { return null } }
/** Só endereços públicos: o servidor não busca páginas da própria rede. */
const publica = (u: string) => { const h = new URL(u).hostname; return h.includes('.') && !/^(\d+\.){3}\d+$|^\[|\.(local|internal|localhost)$/i.test(h) }

/** Título e imagem de capa de um link (lidos no servidor, até 5 s e 400 KB). */
async function previa(url: string): Promise<{ titulo: string | null; capa: string | null }> {
  const nada = { titulo: null, capa: null }
  try {
    if (!publica(url)) return nada
    const yt = lerLinkRef(url)
    if (yt?.fonte === 'youtube') {
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + yt.externo)}`, { signal: AbortSignal.timeout(5000) })
      return { titulo: r.ok ? texto((await r.json() as { title?: string }).title, 300) : null, capa: `https://i.ytimg.com/vi/${yt.externo}/hqdefault.jpg` }
    }
    const r = await fetch(url, { signal: AbortSignal.timeout(5000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Nucleus)', Accept: 'text/html' }, redirect: 'follow' })
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('html')) return nada
    const p = lerPagina((await r.text()).slice(0, 400_000))
    let capa: string | null = null
    try { if (p.imagem) capa = urlCerta(new URL(p.imagem, url).toString()) } catch { /* sem capa */ }
    return { titulo: texto(p.nome, 300), capa }
  } catch { return nada }
}
export async function previaLink(url: string) {
  return tentar<{ url: string; titulo: string | null; capa: string | null }>(async () => {
    await usuario()
    const u = urlCerta(url)
    if (!u) throw new Error('Cole um link que comece com http:// ou https://.')
    return { url: u, ...await previa(u) }
  })
}

/** O canvas é o geral (''), o de uma música ("m:id"), de um projeto ("j:id") ou de um grupo antigo com nome ("p:id"). Por baixo, mora numa parede:
 *  a da música ou do projeto é achada aqui, ou criada na primeira vez. */
async function paredeDe(supabase: Banco, chave: unknown): Promise<string | null> {
  const c = String(chave ?? '')
  if (!c) return null
  const t = c[0], id = uuidOuNull(c.slice(2)), campo = t === 'm' ? 'musica_id' : t === 'j' ? 'projeto_id' : null
  if (!id || c[1] !== ':' || (t !== 'p' && !campo)) throw new Error('Mural desconhecido.')
  if (!campo) return id
  const tem = certo<{ id: string }[]>(await supabase.from('mural_paredes').select('id').eq(campo, id).order('ordem').limit(1))
  if (tem[0]) return tem[0].id
  const dono = await supabase.from(t === 'm' ? 'estudio_musicas' : 'estudio_projetos').select(t === 'm' ? 'nome:titulo' : 'nome').eq('id', id).single()
  if (dono.error) throw new Error('Não achei essa música ou projeto.')
  return certo<{ id: string }>(await supabase.from('mural_paredes').insert({ nome: texto((dono.data as unknown as { nome: string }).nome, 60) ?? 'Sem nome', [campo]: id, ordem: Date.now() % 1e9 }).select('id').single()).id
}

/** Grava o que mudou no canvas. As peças têm o id criado no aparelho: repetir não duplica. */
export async function gravarMural(chave: string, d: Diferenca) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const parede_id = await paredeDe(supabase, chave)
    const pecas = (d.mudar ?? []).slice(0, 1000).map(pecaValida).filter(p => p != null)
    if (pecas.some(p => p.imagem && !p.imagem.startsWith(`${userId}/`))) throw new Error('Imagem desconhecida.')
    if (pecas.length) certo(await supabase.from('mural_itens').upsert(pecas.map(({ l, a, ...p }) => ({ ...p, largura: l, altura: a, parede_id }))))
    const apagar = (d.apagar ?? []).filter(ehId).slice(0, 1000)
    if (apagar.length) certo(await supabase.from('mural_itens').delete().in('id', apagar))
    for (const [de, para] of (d.desligar ?? []).slice(0, 1000)) if (ehId(de) && ehId(para)) certo(await supabase.from('mural_setas').delete().eq('de', de).eq('para', para))
    const setas = (d.ligar ?? []).slice(0, 1000).filter(([de, para]) => ehId(de) && ehId(para) && de !== para).map(([de, para]) => ({ de, para }))
    if (setas.length) certo(await supabase.from('mural_setas').upsert(setas, { ignoreDuplicates: true }))
  })
}

/** Peças que mudam de mural (não copia): entram embaixo do que já existe lá, no mesmo desenho. */
export async function moverPecas(ids: string[], chave: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const quais = (ids ?? []).filter(ehId).slice(0, 500)
    if (!quais.length) return
    const parede_id = await paredeDe(supabase, chave)
    const la = supabase.from('mural_itens').select('y, altura').not('altura', 'is', null)
    const [minhas, outras] = await Promise.all([
      supabase.from('mural_itens').select('id, x, y').in('id', quais), parede_id ? la.eq('parede_id', parede_id) : la.is('parede_id', null)])
    const ms = certo<{ id: string; x: number; y: number }[]>(minhas), os = certo<{ y: number; altura: number }[]>(outras)
    if (!ms.length) throw new Error('A peça ainda não foi salva. Tente de novo.')
    const x0 = Math.min(...ms.map(m => Number(m.x))), y0 = Math.min(...ms.map(m => Number(m.y))), topo = os.length ? Math.max(...os.map(o => Number(o.y) + o.altura)) + 40 : 60
    for (const m of ms) certo(await supabase.from('mural_itens').update({ parede_id, x: 60 + Number(m.x) - x0, y: topo + Number(m.y) - y0 }).eq('id', m.id))
    // seta só existe entre peças do mesmo mural
    const setas = certo<{ de: string; para: string }[]>(await supabase.from('mural_setas').select('de, para').or(`de.in.(${quais.join()}),para.in.(${quais.join()})`))
    for (const s of setas) if (!quais.includes(s.de) || !quais.includes(s.para)) certo(await supabase.from('mural_setas').delete().eq('de', s.de).eq('para', s.para))
  })
}

export async function subirImagemMural(dataUrl: string) {
  return tentar<{ caminho: string }>(async () => {
    const { supabase, userId } = await usuario()
    if (typeof dataUrl !== 'string') throw new Error('Falta a imagem.')
    return { caminho: await subirFoto(supabase, userId, dataUrl) }
  })
}
/** Arquivos de peças apagadas: saem só se nenhuma outra peça usa (duplicadas dividem o arquivo). */
export async function limparImagens(caminhos: string[]) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const cs = [...new Set(caminhos ?? [])].filter(c => typeof c === 'string' && c.startsWith(`${userId}/`)).slice(0, 200)
    if (!cs.length) return
    const uso = new Set(certo<{ imagem: string }[]>(await supabase.from('mural_itens').select('imagem').in('imagem', cs)).map(x => x.imagem)), soltas = cs.filter(c => !uso.has(c))
    if (soltas.length) await supabase.storage.from('mundo').remove(soltas)
  })
}

// ---------- grupos antigos com nome ----------
export async function editarParede(id: string, nome: string) {
  return tentar(async () => {
    const { supabase } = await usuario(), n = texto(nome, 60)
    if (!n) throw new Error('Dê um nome ao grupo.')
    certo(await supabase.from('mural_paredes').update({ nome: n }).eq('id', uuidOuNull(id) ?? ''))
  })
}
/** Apaga o grupo; o que está nele vai para o mural geral. */
export async function apagarParede(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('mural_paredes').delete().eq('id', uuidOuNull(id) ?? ''))
  })
}

// ---------- de fora do canvas (Livros, Filmes) ----------
export type NovoItemMural = { ligar?: string; tipo: 'imagem' | 'frase' | 'cor' | 'link'; texto?: string | null; autor?: string | null; cor?: string | null
  url?: string | null; titulo?: string | null; imagem?: string | null; paleta?: string[]; origem?: 'livros' | 'filmes' | null; origem_id?: string | null }

/** Entra sem lugar marcado: o canvas acomoda na próxima vez que abrir. */
export async function novoItemMural(d: NovoItemMural) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const tipo = ['imagem', 'frase', 'cor', 'link'].includes(d.tipo) ? d.tipo : null
    if (!tipo) throw new Error('Tipo de item desconhecido.')
    const linha: Record<string, unknown> = { tipo, parede_id: await paredeDe(supabase, d.ligar), autor: texto(d.autor, 120), origem: d.origem === 'livros' || d.origem === 'filmes' ? d.origem : null, origem_id: uuidOuNull(d.origem_id) }
    if (tipo === 'frase') { linha.texto = texto(d.texto, 2000); if (!linha.texto) throw new Error('Escreva a frase.') }
    if (tipo === 'cor') { linha.cor = corCerta(d.cor); if (!linha.cor) throw new Error('Cor como #a1b2c3.') }
    if (tipo === 'link') { linha.url = urlCerta(d.url); if (!linha.url) throw new Error('Link inválido.'); const p = await previa(linha.url as string); linha.titulo = texto(d.titulo, 300) ?? p.titulo; linha.texto = texto(d.texto, 2000); if (p.capa) linha.dados = { capa: p.capa } }
    if (tipo === 'imagem') {
      if (typeof d.imagem !== 'string') throw new Error('Falta a imagem.')
      linha.imagem = await subirFoto(supabase, userId, d.imagem)
      linha.paleta = (d.paleta ?? []).map(corCerta).filter(Boolean).slice(0, 5)
      linha.texto = texto(d.texto, 2000)
    }
    const { count } = await supabase.from('mural_itens').select('id', { count: 'exact', head: true })
    Object.assign(linha, posicaoNova(count ?? 0), { z: (count ?? 0) + 1, largura: tipo === 'cor' ? 160 : tipo === 'frase' ? 280 : 240 })
    const r = await supabase.from('mural_itens').insert(linha)
    if (r.error && linha.dados && /dados/.test(r.error.message)) { delete linha.dados; certo(await supabase.from('mural_itens').insert(linha)) } else certo(r) // sem a 0056, entra sem a capa
  })
}
