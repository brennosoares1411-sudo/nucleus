// Peças comuns das ações de servidor de Pessoas, Lugares e Wishlist. Tudo pelo cliente do usuário (RLS).
import { revalidatePath } from 'next/cache'
import { supabaseServidor } from '@/lib/supabase/server'

export type Resultado<T = object> = { erro?: string } & Partial<T>

export async function usuario() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) throw new Error('Sessão expirada; entre de novo.')
  return { supabase, userId: data.claims.sub as string }
}
export async function tentar<T>(f: () => Promise<T | void>): Promise<Resultado<T>> {
  try { return (await f()) ?? {} } catch (e) { return { erro: (e as Error).message } as Resultado<T> } finally { revalidatePath('/', 'layout') }
}
export const ok = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => { if (r.error) throw new Error(r.error.message); return r.data as T }
export const texto = (s: unknown, max = 120) => typeof s === 'string' && s.trim() ? s.trim().slice(0, max) : null
export const dataOuNull = (d: unknown) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null
export const uuidOuNull = (v: unknown) => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v) ? v : null

/** data URL já reduzida no aparelho → arquivo na pasta do usuário, no bucket "mundo". */
export async function subirFoto(supabase: Awaited<ReturnType<typeof usuario>>['supabase'], userId: string, dataUrl: string) {
  const m = dataUrl.match(/^data:(image\/(png|webp|jpeg));base64,(.+)$/)
  if (!m) throw new Error('Foto em formato desconhecido.')
  const bytes = Buffer.from(m[3], 'base64')
  if (bytes.length > 4 * 1024 * 1024) throw new Error('Foto grande demais (máx. 4 MB).')
  const caminho = `${userId}/${crypto.randomUUID()}.${m[2] === 'jpeg' ? 'jpg' : m[2]}`
  ok(await supabase.storage.from('mundo').upload(caminho, bytes, { contentType: m[1] }))
  return caminho
}

/** Troca (ou tira, com null) a foto de uma linha e apaga o arquivo antigo. */
export async function trocarFotoDe(tabela: 'visitas' | 'desejos' | 'titulos' | 'livros' | 'citacoes', id: string, dataUrl: string | null) {
  const { supabase, userId } = await usuario()
  const antiga = ok<{ foto: string | null }>(await supabase.from(tabela).select('foto').eq('id', id).single()).foto
  const foto = dataUrl ? await subirFoto(supabase, userId, dataUrl) : null
  ok(await supabase.from(tabela).update({ foto, no_drive: false }).eq('id', id))
  if (antiga) await supabase.storage.from('mundo').remove([antiga])
}

/** Apaga a linha e as fotos dela (pessoas não têm foto). */
export async function apagarCom(tabela: 'pessoas' | 'lugares' | 'visitas' | 'desejos', id: string) {
  const { supabase } = await usuario()
  const fotos: (string | null)[] = []
  if (tabela === 'lugares') fotos.push(...ok<{ foto: string | null }[]>(await supabase.from('visitas').select('foto').eq('lugar_id', id)).map(v => v.foto))
  else if (tabela !== 'pessoas') fotos.push(ok<{ foto: string | null }>(await supabase.from(tabela).select('foto').eq('id', id).single()).foto)
  ok(await supabase.from(tabela).delete().eq('id', id))
  const soltas = fotos.filter((f): f is string => Boolean(f))
  if (soltas.length) await supabase.storage.from('mundo').remove(soltas)
}

/** O Supabase devolve no máximo 1000 linhas por consulta: busca em blocos até acabar. */
export async function lerTudo<T>(bloco: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const tudo: T[] = []
  for (let de = 0; ; de += 1000) {
    const r = await bloco(de, de + 999)
    if (r.error) throw new Error(r.error.message)
    tudo.push(...(r.data ?? []))
    if ((r.data?.length ?? 0) < 1000) return tudo
  }
}
