// Estúdio · importar do WhatsApp: o Gemini lê só o que a pessoa deixou marcado na tela.
// JSON { textos } separa letra, nota e o que não é música; um áudio no corpo (até 4,2 MB) volta transcrito. Nada é gravado aqui.
import { usuario } from '@/lib/mundo-banco'
import { geminiJSON } from '@/lib/gemini'
import { mimeParaGemini, podeIrAoGemini } from '@/lib/estudio-ia'
import { lerAudio, lerTextos, PEDIDO_AUDIO, pedidoTextos } from '@/lib/whats'

export const maxDuration = 60
const erro = (msg: string, status: number) => Response.json({ erro: msg }, { status })

export async function POST(req: Request) {
  try {
    await usuario()
    if (!podeIrAoGemini('whats')) return erro('Mensagens não vão para a IA.', 403)
    const tipo = req.headers.get('content-type') ?? ''
    if (tipo.includes('application/json')) {
      const { textos } = await req.json().catch(() => ({})) as { textos?: unknown }
      if (!Array.isArray(textos) || !textos.length || textos.length > 40) return erro('Nada para ler.', 400)
      const certos = textos.map(t => String(t ?? '').slice(0, 3000))
      return Response.json({ itens: lerTextos(await geminiJSON([{ text: pedidoTextos(certos) }], 50000), certos.length) })
    }
    const audio = Buffer.from(await req.arrayBuffer())
    if (!audio.length) return erro('Áudio vazio.', 400)
    return Response.json(lerAudio(await geminiJSON([{ inline_data: { mime_type: mimeParaGemini(tipo), data: audio.toString('base64') } }, { text: PEDIDO_AUDIO }], 50000, 0.2)))
  } catch (e) {
    const m = (e as Error).message
    return /limite/.test(m) ? erro(m, 429) : erro(/^Gemini 4\d\d/.test(m) ? 'O Gemini não aceitou esta mensagem.' : m, 500)
  }
}
