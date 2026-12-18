import { randomUUID } from 'node:crypto'
import { supabaseAdmin } from '@/lib/supabase/server'
import { donoDaChave, texto } from '@/lib/atalho'
import { lerPagina } from '@/lib/mundo'
import { lerColado, posicaoNova } from '@/lib/mural'

// M82 Mural pelo Compartilhar do iPhone (Atalho "Salvar no mural", com a chave de Ajustes).
//   Formulário com Arquivo (imagem JPEG/PNG/WebP até 4 MB) ou Texto (link, cor #a1b2c3 ou frase). Cai em "Sem parede". Sem IA.
const TIPOS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

export async function POST(req: Request) {
  const dono = await donoDaChave(req)
  if ('erro' in dono) return dono.erro
  const db = supabaseAdmin()
  let arq: File | null = null, txt = ''
  const ct = req.headers.get('content-type') ?? ''
  try {
    if (ct.includes('multipart/form-data')) {
      const f = await req.formData()
      const a = f.get('Arquivo'); if (a && typeof a !== 'string') arq = a
      txt = String(f.get('Texto') ?? '')
    } else if (ct.startsWith('image/')) arq = new File([await req.arrayBuffer()], 'imagem', { type: ct.split(';')[0] })
    else { const b = await req.text(); try { const j = JSON.parse(b); txt = String(j.texto ?? j.url ?? '') } catch { txt = b } }
  } catch { return texto('Grande demais para o Atalho (até 4 MB). Use "Redimensionar Imagem" antes de enviar.', 413) }

  const { count } = await db.from('mural_itens').select('id', { count: 'exact', head: true }).eq('user_id', dono.userId)
  const base = { user_id: dono.userId, parede_id: null, origem: 'atalho', ...posicaoNova(count ?? 0), z: (count ?? 0) + 1 }
  let linha: Record<string, unknown>
  if (arq && arq.size) {
    const ext = TIPOS[arq.type]
    if (!ext) return texto('Mande a imagem como JPEG (ação "Converter Imagem" no Atalho).', 415)
    if (arq.size > 4 * 1024 * 1024) return texto('Imagem grande demais (até 4 MB). Use "Redimensionar Imagem" para 1600.', 413)
    const caminho = `${dono.userId}/${randomUUID()}.${ext}`
    const up = await db.storage.from('mundo').upload(caminho, await arq.arrayBuffer(), { contentType: arq.type })
    if (up.error) return texto(`Não guardou a imagem: ${up.error.message}`, 500)
    linha = { ...base, tipo: 'imagem', imagem: caminho, texto: txt.trim().slice(0, 2000) || null }
  } else {
    const c = lerColado(txt)
    if (!c) return texto('Não recebi nada. Compartilhe uma imagem, um link ou um texto.', 400)
    if (c.tipo === 'link') {
      let titulo: string | null = null
      try { const r = await fetch(c.url, { signal: AbortSignal.timeout(5000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Nucleus)' } }); if (r.ok) titulo = lerPagina((await r.text()).slice(0, 400_000)).nome?.slice(0, 300) ?? null } catch { /* sem prévia */ }
      linha = { ...base, tipo: 'link', url: c.url.slice(0, 2000), titulo }
    } else linha = c.tipo === 'cor' ? { ...base, tipo: 'cor', cor: c.cor, largura: 160 } : { ...base, tipo: 'frase', texto: c.texto, largura: 280 }
  }
  const { error } = await db.from('mural_itens').insert(linha)
  if (error) return texto(/mural_|does not exist|schema cache/.test(error.message) ? 'Falta rodar a migração 0045 no Supabase.' : `Não salvou: ${error.message}`, 500)
  return texto('No mural, em "Sem parede".')
}
