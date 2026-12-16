import { supabaseAdmin } from '@/lib/supabase/server'
import { donoDaChave, texto } from '@/lib/atalho'
import { hojeSP } from '@/lib/linguagem'
import { numeroPreco } from '@/lib/mundo'
import { abrirLink, anotarPreco, lerLoja, linkSeguro } from '@/lib/preco'

export const maxDuration = 30

// Wishlist pelo Compartilhar do iPhone (Atalho com a chave de Ajustes).
// O Atalho roda um código na página que VOCÊ abriu no Safari e manda o que leu:
//   POST {"url": "...", "nome": "...", "preco": "1.389,00", "imagem": "https://..."}
// Sem nome/preço (ex.: compartilhado de outro app, só o link), o servidor tenta ler a página; a loja pode bloquear.
const nomeDaLoja = (u: URL) => u.hostname.replace(/^(www|loja|m|produto|produtos)\./, '').split('.')[0].replace(/^./, c => c.toUpperCase())

async function fotoDe(url: string | null) {
  if (!url || !linkSeguro(url)) return null
  try {
    const { r } = await abrirLink(url)
    const tipo = r.headers.get('content-type')?.split(';')[0] ?? ''
    if (!r.ok || !/^image\/(jpeg|png|webp)$/.test(tipo)) return null
    const bytes = Buffer.from(await r.arrayBuffer())
    return bytes.length <= 3 * 1024 * 1024 ? { bytes, tipo } : null
  } catch { return null }
}

export async function POST(req: Request) {
  const dono = await donoDaChave(req)
  if ('erro' in dono) return dono.erro
  const bruto = (await req.text().catch(() => '')).trim()
  let c: { url?: string; nome?: string; preco?: string | number; imagem?: string } = {}
  try { c = JSON.parse(bruto) } catch { c = { url: bruto.match(/https:\/\/\S+/)?.[0] } }
  const u = linkSeguro(String(c.url ?? '').trim())
  if (!u) return texto('Não recebi o link da página. Compartilhe pelo Safari.', 400)
  let nome = String(c.nome ?? '').replace(/\s+/g, ' ').trim().slice(0, 120)
  let preco = numeroPreco(c.preco ?? null)
  let imagem = typeof c.imagem === 'string' ? c.imagem : null
  if (!nome || preco == null) {
    const p = await lerLoja(u.href).catch(() => null)
    nome ||= p?.nome?.slice(0, 120) ?? ''
    preco ??= p?.preco ?? null
    imagem ??= p?.imagem ?? null
  }
  nome ||= `Item de ${nomeDaLoja(u)}`
  const db = supabaseAdmin(), user_id = dono.userId
  const foto = await fotoDe(imagem)
  let caminho: string | null = null
  if (foto) {
    caminho = `${user_id}/${crypto.randomUUID()}.${foto.tipo === 'image/jpeg' ? 'jpg' : foto.tipo.split('/')[1]}`
    const { error } = await db.storage.from('mundo').upload(caminho, foto.bytes, { contentType: foto.tipo })
    if (error) caminho = null
  }
  const { data: item, error } = await db.from('desejos').insert({ user_id, nome, prioridade: 2, foto: caminho }).select('id').single()
  if (error) return texto(`Não salvou: ${error.message}`, 500)
  await db.from('lojas').insert({ user_id, desejo_id: item.id, nome: nomeDaLoja(u), link: u.href, preco, automatico: preco != null, conferido_em: new Date().toISOString() })
  if (preco != null) await anotarPreco(db, user_id, item.id, hojeSP().data).catch(() => null)
  const brl = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v)
  return texto(preco != null ? `Na Wishlist: ${nome} · ${brl(preco)}` : `Na Wishlist: ${nome} (sem preço: abra o item e mande um print da loja)`)
}
