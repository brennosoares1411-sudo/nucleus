'use server'
// Ações do Guarda-roupa: peças (foto no Storage), looks e look usado no dia. Tudo pelo cliente do usuário (RLS).
import { revalidatePath } from 'next/cache'
import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { COMPARTIMENTOS, ESTACOES, OCASIOES, TIPOS, categoriaDoTipo, compartimentoDoTipo, type Tipo } from '@/lib/guarda-roupa'
import { palpitarPecas, type Palpite } from '@/lib/guarda-roupa-ia'
import type { ItemLook } from '@/lib/guarda-roupa-dados'

type Resultado<T = object> = { erro?: string } & Partial<T>
const BUCKET = 'guarda-roupa'

async function usuario() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) throw new Error('Sessão expirada; entre de novo.')
  return { supabase, userId: data.claims.sub as string }
}
async function tentar<T>(f: () => Promise<T | void>): Promise<Resultado<T>> {
  try { return (await f()) ?? {} } catch (e) { return { erro: (e as Error).message } as Resultado<T> } finally { revalidatePath('/', 'layout') }
}
const ok = <T>(r: { error: { message: string } | null; data?: unknown }) => { if (r.error) throw new Error(r.error.message); return r.data as T }
const texto = (s: unknown, max = 80) => typeof s === 'string' && s.trim() ? s.trim().slice(0, max) : null
const dataOuNull = (d: unknown) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null

/** data URL (PNG/WebP/JPEG, já reduzida no aparelho) → arquivo na pasta do usuário. */
async function subirFoto(supabase: Awaited<ReturnType<typeof usuario>>['supabase'], userId: string, dataUrl: string) {
  const m = dataUrl.match(/^data:(image\/(png|webp|jpeg));base64,(.+)$/)
  if (!m) throw new Error('Foto em formato desconhecido.')
  const bytes = Buffer.from(m[3], 'base64')
  if (bytes.length > 4 * 1024 * 1024) throw new Error('Foto grande demais (máx. 4 MB).')
  const caminho = `${userId}/${crypto.randomUUID()}.${m[2] === 'jpeg' ? 'jpg' : m[2]}`
  ok(await supabase.storage.from(BUCKET).upload(caminho, bytes, { contentType: m[1] }))
  return caminho
}

// ---------- Peças ----------
/** Foto nova (colada, escolhida ou tirada) vira rascunho; o tipo vem na revisão. */
export async function enviarFoto(dataUrl: string) {
  return tentar<{ id: string }>(async () => {
    const { supabase, userId } = await usuario()
    const foto = await subirFoto(supabase, userId, dataUrl)
    const r = ok<{ id: string }>(await supabase.from('pecas').insert({ foto }).select('id').single())
    return { id: r.id }
  })
}

/** Palpites do Gemini para as fotos (tipo, cor, estação, ocasião). Nada é salvo aqui. */
export async function palpitar(ids: string[]) {
  return tentar<{ palpites: Record<string, Palpite> }>(async () => {
    const { supabase } = await usuario()
    const linhas = ok<{ id: string; foto: string }[]>(await supabase.from('pecas').select('id, foto').in('id', ids.slice(0, 24)))
    const fotos = await Promise.all(linhas.map(async l => {
      const { data, error } = await supabase.storage.from(BUCKET).download(l.foto)
      if (error || !data) throw new Error('Não consegui ler uma das fotos.')
      return { mime: data.type || 'image/png', base64: Buffer.from(await data.arrayBuffer()).toString('base64') }
    }))
    const p = await palpitarPecas(fotos)
    return { palpites: Object.fromEntries(linhas.map((l, k) => [l.id, p[k]])) }
  })
}

export type DadosPeca = { id: string; nome: string; tipo: Tipo; cor: string | null; cor_nome: string | null; estacoes: string[]; ocasioes: string[]
  tamanho: string | null; material: string | null; compra: string | null; compartimento: string | null; favorita: boolean }
/** Salva (revisão de rascunho ou edição). Foto e tipo são obrigatórios; o resto pode ficar vazio. */
export async function salvarPecas(lista: DadosPeca[]) {
  return tentar(async () => {
    const { supabase } = await usuario()
    for (const p of lista.slice(0, 40)) {
      if (!(p.tipo in TIPOS)) throw new Error(`Escolha o tipo de "${p.nome || 'peça'}".`)
      const ocasioes = (p.ocasioes ?? []).filter(o => (OCASIOES as readonly string[]).includes(o))
      ok(await supabase.from('pecas').update({
        nome: texto(p.nome) ?? TIPOS[p.tipo], tipo: p.tipo, categoria: categoriaDoTipo(p.tipo), rascunho: false,
        cor: p.cor && /^#[0-9a-f]{6}$/i.test(p.cor) ? p.cor : null, cor_nome: texto(p.cor_nome, 30),
        estacoes: (p.estacoes ?? []).filter(e => (ESTACOES as readonly string[]).includes(e)), ocasioes,
        tamanho: texto(p.tamanho, 20), material: texto(p.material, 40), compra: dataOuNull(p.compra), favorita: Boolean(p.favorita),
        compartimento: COMPARTIMENTOS.some(c => c.id === p.compartimento) ? p.compartimento : compartimentoDoTipo(p.tipo, ocasioes),
      }).eq('id', p.id))
    }
  })
}
export async function trocarFoto(id: string, dataUrl: string) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const antiga = ok<{ foto: string }>(await supabase.from('pecas').select('foto').eq('id', id).single()).foto
    const foto = await subirFoto(supabase, userId, dataUrl)
    ok(await supabase.from('pecas').update({ foto, no_drive: false }).eq('id', id))
    await supabase.storage.from(BUCKET).remove([antiga])
  })
}
export async function apagarPecas(ids: string[]) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const fotos = ok<{ foto: string }[]>(await supabase.from('pecas').select('foto').in('id', ids))
    ok(await supabase.from('pecas').delete().in('id', ids))
    if (fotos.length) await supabase.storage.from(BUCKET).remove(fotos.map(f => f.foto))
  })
}
export async function favoritarPeca(id: string, favorita: boolean) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('pecas').update({ favorita }).eq('id', id)) })
}
/** Doar, vender ou manter (null desfaz). */
export async function destinoPeca(id: string, destino: 'doar' | 'vender' | 'manter' | null) {
  return tentar(async () => {
    const { supabase } = await usuario()
    ok(await supabase.from('pecas').update({ destino, destino_em: destino ? hojeSP().data : null }).eq('id', id))
  })
}
/** Doada ou vendida: sai do armário (null volta). Fica no histórico dos looks. */
export async function saiuPeca(id: string, saiu: boolean) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('pecas').update({ saiu_em: saiu ? hojeSP().data : null }).eq('id', id)) })
}

// ---------- Looks ----------
const limparItens = (itens: ItemLook[]) => itens.slice(0, 20).filter(i => typeof i.p === 'string').map(i => ({
  p: i.p, x: Math.round(Math.max(-20, Math.min(100, Number(i.x) || 0)) * 10) / 10, y: Math.round(Math.max(-20, Math.min(100, Number(i.y) || 0)) * 10) / 10,
  s: Math.round(Math.max(10, Math.min(80, Number(i.s) || 34))), r: Math.round(Math.max(-45, Math.min(45, Number(i.r) || 0))) }))
export async function salvarLook(l: { id?: string; nome: string; ocasiao: string | null; favorito: boolean; itens: ItemLook[] }) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    if (!l.itens.length) throw new Error('Ponha pelo menos uma peça na colagem.')
    const linha = { nome: texto(l.nome) ?? 'Look', ocasiao: (OCASIOES as readonly string[]).includes(l.ocasiao ?? '') ? l.ocasiao : null, favorito: Boolean(l.favorito),
      itens: limparItens(l.itens), atualizado_em: new Date().toISOString() }
    const r = ok<{ id: string }>(l.id ? await supabase.from('looks').update(linha).eq('id', l.id).select('id').single() : await supabase.from('looks').insert(linha).select('id').single())
    return { id: r.id }
  })
}
export async function apagarLook(id: string) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('looks').delete().eq('id', id)) })
}

// ---------- Look usado ----------
/** Um registro por dia: registrar de novo no mesmo dia troca o anterior. */
export async function registrarUso(u: { data: string; look_id: string | null; pecas: string[]; lugar: string | null; ocasiao: string | null }) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const data = dataOuNull(u.data); if (!data) throw new Error('Escolha o dia.')
    if (!u.pecas.length) throw new Error('Nenhuma peça no look.')
    ok(await supabase.from('looks_usados').upsert({ user_id: userId, data, look_id: u.look_id || null, pecas: [...new Set(u.pecas)].slice(0, 20), lugar: texto(u.lugar, 120),
      ocasiao: (OCASIOES as readonly string[]).includes(u.ocasiao ?? '') ? u.ocasiao : null }, { onConflict: 'user_id,data' }))
  })
}
export async function apagarUso(id: string) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('looks_usados').delete().eq('id', id)) })
}
