import { supabaseAdmin } from '@/lib/supabase/server'
import { donoDaChave, texto } from '@/lib/atalho'
import { enviarDocumento } from '@/lib/drive'

// Atalho do iOS "Documento no Nucleus": "Digitalizar documentos" e envia:
//   POST multipart/form-data, campo "arquivo" (PDF ou imagem) e, se quiser, "nome"  com  Authorization: Bearer <chave criada em Ajustes>
// O arquivo vai para o Drive e entra um documento novo; a categoria, o número e o vencimento você completa no app.
export async function POST(req: Request) {
  const dono = await donoDaChave(req)
  if ('erro' in dono) return dono.erro
  const form = await req.formData().catch(() => null)
  const f = form?.get('arquivo')
  if (!(f instanceof File) || !f.size) return texto('Não recebi o arquivo (campo "arquivo").', 400)
  if (f.size > 4 * 1024 * 1024) return texto('Arquivo acima de 4 MB: no Atalho, reduza a qualidade da digitalização.', 413)
  const tipo = f.type || (f.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg')
  const admin = supabaseAdmin()
  const { data: integ } = await admin.from('integracoes').select('google_refresh_token').eq('user_id', dono.userId).maybeSingle()
  if (!integ?.google_refresh_token) return texto('Conecte o Google Drive em Ajustes no Nucleus.', 409)
  const nome = String(form?.get('nome') ?? '').trim().slice(0, 120) || f.name.replace(/\.[^.]+$/, '') || 'Documento digitalizado'
  try {
    const arquivo = await enviarDocumento(integ.google_refresh_token, `${nome}${/pdf/.test(tipo) ? '.pdf' : '.jpg'}`, tipo, f)
    const { error } = await admin.from('documentos').insert({ user_id: dono.userId, nome, arquivo_id: arquivo, arquivo_nome: f.name.slice(0, 120) })
    if (error) return texto(`Não salvou: ${error.message}`, 500)
  } catch (e) { return texto((e as Error).message, 500) }
  return texto(`Guardado: ${nome}. Complete os dados em Documentos.`)
}
