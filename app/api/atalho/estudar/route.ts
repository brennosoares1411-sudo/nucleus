import { supabaseAdmin } from '@/lib/supabase/server'
import { donoDaChave, texto } from '@/lib/atalho'
import { linkDoTexto } from '@/lib/estudos-hoje'

// "Guardar para estudar" pelo Compartilhar do iPhone (Atalho com a chave de Ajustes).
//   POST {"url": "...", "titulo": "..."}  ou o texto/link puro. Cai em Estudos → Hoje → Para estudar.
export async function POST(req: Request) {
  const dono = await donoDaChave(req)
  if ('erro' in dono) return dono.erro
  const bruto = (await req.text().catch(() => '')).trim()
  let c: { url?: unknown; titulo?: unknown; texto?: unknown } = {}
  try { const j = JSON.parse(bruto); if (j && typeof j === 'object') c = j } catch { c = { texto: bruto } }
  const url = linkDoTexto(String(c.url ?? c.texto ?? ''))
  if (!url) return texto('Não recebi um link. Compartilhe a página ou o vídeo.', 400)
  const titulo = typeof c.titulo === 'string' && c.titulo.trim() ? c.titulo.trim().slice(0, 300) : null
  const { error } = await supabaseAdmin().from('estudos_para_estudar').insert({ user_id: dono.userId, url, titulo })
  if (error) return texto(/estudos_|does not exist|schema cache/.test(error.message) ? 'Falta rodar a migração 0036 no Supabase.' : `Não salvou: ${error.message}`, 500)
  return texto(`Guardado para estudar${titulo ? `: ${titulo}` : ''}`)
}
