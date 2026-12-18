// Estúdio · S7: transcreve a letra cantada de uma fita com o Gemini grátis. Só a pedido, só o áudio da própria fita,
// e volta como rascunho (a pessoa confere e decide se leva para a música). Mix e master nunca passam por aqui.
import { usuario, uuidOuNull } from '@/lib/mundo-banco'
import { trechoDoDrive } from '@/lib/drive'
import { acessoGoogle } from '@/lib/estudio-drive'
import { geminiJSON } from '@/lib/gemini'
import { lerTranscricao, MAX_AUDIO_IA, mimeParaGemini, pedidoTranscricao } from '@/lib/estudio-ia'

export const maxDuration = 60
const erro = (msg: string, status: number) => Response.json({ erro: msg }, { status })

export async function POST(req: Request) {
  try {
    const { supabase, userId } = await usuario()
    const corpo = await req.json().catch(() => ({})) as { id?: unknown }
    const id = uuidOuNull(corpo.id)
    if (!id) return erro('Fita não encontrada.', 404)
    const { data } = await supabase.from('estudio_fitas').select('*').eq('id', id).maybeSingle()
    if (!data || data.tipo !== 'audio') return erro('Fita não encontrada.', 404)
    if (data.papel === 'mix' || data.papel === 'master') return erro('Mix e master não vão para a IA.', 403)
    if (!data.drive_id || !data.tamanho) return erro('A fita ainda não chegou ao Drive.', 409)
    const total = Number(data.tamanho)
    if (total > MAX_AUDIO_IA) return erro('Fita longa demais para o Gemini grátis (até uns 14 MB). Apare e baixe um trecho, ou transcreva em partes.', 413)
    const pedido = pedidoTranscricao('fita')
    const r = await trechoDoDrive(await acessoGoogle(userId), data.drive_id, 0, total - 1)
    if (!r.ok) return erro('O Drive não entregou o áudio.', 502)
    const audio = Buffer.from(await r.arrayBuffer()).toString('base64')
    const resposta = await geminiJSON([{ inline_data: { mime_type: mimeParaGemini(data.mime ?? ''), data: audio } }, { text: pedido }], 50000, 0.2)
    return Response.json({ letra: lerTranscricao(resposta) })
  } catch (e) {
    const m = (e as Error).message
    return erro(/^Gemini 4\d\d/.test(m) ? 'O Gemini não aceitou esse áudio. Tente uma fita gravada aqui ou em .mp3.' : m, 500)
  }
}
