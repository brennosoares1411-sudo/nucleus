import { supabaseAdmin } from '@/lib/supabase/server'
import { donoDaChave, texto } from '@/lib/atalho'

// Atalho do iOS "Peças no Nucleus": escolhe fotos, o iPhone tira o fundo ("Remover Fundo"), reduz e manda uma por vez:
//   POST multipart/form-data, campo "foto" (arquivo PNG)  com  Authorization: Bearer <chave criada em Ajustes>
// Cada foto vira um rascunho; a revisão (tipo, cor… com o Gemini) é no app, em Guarda-roupa.
const TIPOS = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/heic': null } as Record<string, string | null>

export async function POST(req: Request) {
  const dono = await donoDaChave(req)
  if ('erro' in dono) return dono.erro
  const form = await req.formData().catch(() => null)
  const arquivos = (form?.getAll('foto') ?? []).filter((f): f is File => f instanceof File && f.size > 0)
  if (!arquivos.length) return texto('Não recebi a foto (campo "foto").', 400)
  const admin = supabaseAdmin()
  for (const f of arquivos.slice(0, 10)) {
    const ext = TIPOS[f.type] ?? (f.name.toLowerCase().endsWith('.png') ? 'png' : null)
    if (!ext) return texto('Mande a foto em PNG (o "Remover Fundo" já entrega assim).', 415)
    if (f.size > 4 * 1024 * 1024) return texto('Foto grande demais: no Atalho, redimensione para 600 de largura antes de enviar.', 413)
    const caminho = `${dono.userId}/${crypto.randomUUID()}.${ext}`
    const up = await admin.storage.from('guarda-roupa').upload(caminho, f, { contentType: f.type || 'image/png' })
    if (up.error) return texto(`Não salvou: ${up.error.message}`, 500)
    const { error } = await admin.from('pecas').insert({ user_id: dono.userId, foto: caminho })
    if (error) return texto(`Não salvou: ${error.message}`, 500)
  }
  const { count } = await admin.from('pecas').select('id', { count: 'exact', head: true }).eq('user_id', dono.userId).eq('rascunho', true)
  return texto(`Recebida. ${count ?? 1} para revisar no Guarda-roupa.`)
}
