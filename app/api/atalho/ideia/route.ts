import { randomUUID } from 'node:crypto'
import { supabaseAdmin } from '@/lib/supabase/server'
import { donoDaChave, texto } from '@/lib/atalho'
import { subirFitaInteira } from '@/lib/drive'
import { acessoGoogle, pastaDoUsuario, SEM_DRIVE } from '@/lib/estudio-drive'
import { mimeDoArquivo, nomeNoDrive, tituloDoArquivo } from '@/lib/estudio-audio'

// Estúdio · S7: "Ideia musical" pelo Compartilhar do iPhone (o áudio do WhatsApp). Atalho com a chave de Ajustes:
//   POST com formulário (campo Arquivo = o áudio) ou o áudio puro no corpo; o nome pode vir em X-Nome.
// O áudio vai direto para o seu Drive (pasta "Nucleus Estúdio") e aparece como música no Estúdio. Nada passa pela IA.
// O tom e o BPM ficam para depois: no áudio, "Descobrir" faz a conta no aparelho.
export const maxDuration = 60
const MAX = Math.floor(4.3 * 1024 * 1024) // a Vercel não aceita corpo maior que 4,5 MB

export async function POST(req: Request) {
  const dono = await donoDaChave(req)
  if ('erro' in dono) return dono.erro
  let dados: ArrayBuffer | null = null, nome = '', tipo = ''
  const ct = req.headers.get('content-type') ?? ''
  try {
    if (ct.includes('multipart/form-data')) {
      const form = await req.formData()
      const arq = (form.get('Arquivo') ?? [...form.values()].find(v => typeof v !== 'string')) as File | null
      if (arq && typeof arq !== 'string') { dados = await arq.arrayBuffer(); nome = arq.name; tipo = arq.type }
    } else { dados = await req.arrayBuffer(); tipo = ct }
  } catch { return texto('Áudio grande demais para o Atalho (até 4 MB). Salve o áudio e use Enviar áudio dentro de uma música.', 413) }
  if (!dados?.byteLength) return texto('Não recebi o áudio. Compartilhe a mensagem de voz pelo Atalho.', 400)
  if (dados.byteLength > MAX) return texto('Áudio grande demais para o Atalho (até 4 MB). Salve o áudio e use Enviar áudio dentro de uma música.', 413)

  const bruto = req.headers.get('x-nome') ?? ''
  let dito = bruto
  try { dito = decodeURIComponent(bruto) } catch { /* veio sem codificar */ }
  dito = dito.trim().slice(0, 200)
  nome = dito || nome
  const id = randomUUID()
  const mime = mimeDoArquivo(nome || 'audio.opus', tipo)
  const titulo = tituloDoArquivo(nome || 'PTT-00000000')
  const db = supabaseAdmin()
  try {
    const acesso = await acessoGoogle(dono.userId)
    const pasta = await pastaDoUsuario(db, dono.userId, acesso)
    const drive = await subirFitaInteira(acesso, { pasta, nome: nomeNoDrive(id, titulo, mime), mime, fita: id, dados })
    const { error } = await db.from('estudio_fitas').insert({ id, user_id: dono.userId, tipo: 'audio', titulo, origem: 'whats', mime, tamanho: dados.byteLength, drive_id: drive })
    if (error) return texto(/estudio_fitas|does not exist|schema cache/.test(error.message) ? 'Falta rodar a migração 0041 no Supabase.' : `Não salvou: ${error.message}`, 500)
    return texto(`Guardada no Estúdio: ${titulo}`)
  } catch (e) {
    const m = (e as Error).message
    return texto(m === SEM_DRIVE ? m : `Não guardou: ${m}`, m === SEM_DRIVE ? 400 : 500)
  }
}
