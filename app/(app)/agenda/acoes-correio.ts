'use server'
// Agenda: o correio do Gmail por dia (só a caixa Principal). Nada é guardado no Nucleus.
import { cartaInteira, correioDoPeriodo, marcarLida, type CartaDia, type CartaInteira } from '@/lib/gmail'
import { usuario } from '@/lib/mundo-banco'

const DIA = /^\d{4}-\d{2}-\d{2}$/

export async function lerCorreioDoPeriodo(de: string, ate: string): Promise<{ erro?: string; porDia?: Record<string, CartaDia[]>; podeMarcar?: boolean }> {
  try {
    if (!DIA.test(de) || !DIA.test(ate) || de > ate) throw new Error('Período inválido.')
    const { userId } = await usuario()
    return await correioDoPeriodo(userId, de, ate)
  } catch (e) {
    const erro = (e as Error).message
    if (!/não conectado/i.test(erro)) console.error('[agenda/correio]', erro)
    return { erro }
  }
}

export async function lerCarta(id: string): Promise<{ erro?: string; carta?: CartaInteira }> {
  try { const { userId } = await usuario(); return { carta: await cartaInteira(userId, id) } } catch (e) { return { erro: (e as Error).message } }
}

export async function marcarCartaLida(id: string): Promise<{ erro?: string }> {
  try { const { userId } = await usuario(); await marcarLida(userId, id); return {} } catch (e) { return { erro: (e as Error).message } }
}
