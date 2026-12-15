'use server'
// Casa, ideias escolhidas: histórico de preço (F17), validade estimada (IA15) e problema da casa por foto (IA17).
import { geminiJSON } from '@/lib/gemini'
import { normalizar } from '@/lib/casa'
import { ok, texto, usuario } from '@/lib/mundo-banco'

export type PontoPreco = { data: string; valor: number; unidade: string }

/** Preços já pagos por um item do estoque, do mais antigo ao mais novo. */
export async function historicoPreco(nome: string): Promise<{ erro?: string; pontos?: PontoPreco[] }> {
  try {
    const { supabase } = await usuario()
    const linhas = ok<PontoPreco[]>(await supabase.from('precos_item').select('data, valor, unidade').eq('nome', normalizar(nome)).order('data').limit(60))
    return { pontos: linhas.map(l => ({ ...l, valor: Number(l.valor) })) }
  } catch (e) { return { erro: (e as Error).message } }
}

/** IA15: quantos dias dura o item depois de comprado. Só o nome do item e o lugar vão ao Gemini. */
export async function estimarValidade(nome: string, lugar: string): Promise<{ erro?: string; dias?: number; nota?: string }> {
  try {
    await usuario()
    const n = texto(nome, 80)
    if (!n) throw new Error('Escreva o nome do item.')
    const r = await geminiJSON<{ dias?: number; nota?: string }>([{ text: `Item de despensa no Brasil: "${n}", guardado ${lugar === 'geladeira' ? 'na geladeira' : lugar === 'congelador' ? 'no congelador' : 'no armário'}.
Quantos dias costuma durar depois de comprado, fechado? Responda só JSON {"dias": número inteiro, "nota": "uma frase curta sobre depois de aberto"}.` }])
    const dias = Math.round(Number(r.dias))
    if (!(dias > 0)) throw new Error('A IA não soube estimar. Confira na embalagem.')
    return { dias: Math.min(dias, 1095), nota: typeof r.nota === 'string' ? r.nota.slice(0, 160) : undefined }
  } catch (e) { return { erro: (e as Error).message } }
}

/** IA17: foto de um problema da casa (mofo, mancha, vazamento) → o que pode ser e o que fazer, com cautela. A foto vai ao Gemini; nada é guardado. */
export async function problemaPorFoto(dataUrl: string): Promise<{ erro?: string; resposta?: { o_que: string; passos: string[]; chamar_profissional: boolean } }> {
  try {
    await usuario()
    const m = dataUrl.match(/^data:(image\/(?:png|webp|jpeg));base64,(.+)$/)
    if (!m || m[2].length > 6_000_000) throw new Error('Foto inválida ou grande demais.')
    const r = await geminiJSON<{ o_que?: string; passos?: string[]; chamar_profissional?: boolean }>([
      { text: `Esta é a foto de um problema numa casa no Brasil (mofo, mancha, infiltração, rachadura, vazamento...). Diga com cautela o que provavelmente é, sem afirmar nada que não dê para ver, e o que a pessoa pode fazer por conta própria com segurança.
Se houver risco (elétrica, gás, estrutura, infiltração que volta), diga para chamar um profissional.
Responda só JSON {"o_que": "uma ou duas frases", "passos": ["até 5 passos curtos"], "chamar_profissional": true|false}.` },
      { inline_data: { mime_type: m[1], data: m[2] } }], 30000)
    if (!r.o_que) throw new Error('Não consegui ver o problema nessa foto.')
    return { resposta: { o_que: String(r.o_que).slice(0, 400), passos: (r.passos ?? []).slice(0, 5).map(x => String(x).slice(0, 200)), chamar_profissional: Boolean(r.chamar_profissional) } }
  } catch (e) { return { erro: (e as Error).message } }
}
