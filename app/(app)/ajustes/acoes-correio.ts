'use server'
// Ajustes: caixa de correio (Gmail, só leitura), explicar erro de integração (IA47) e sugerir automações (IA48).
import { caixaDeEntrada, type Carta } from '@/lib/gmail'
import { geminiJSON } from '@/lib/gemini'
import { usuario } from '@/lib/mundo-banco'

export async function lerCorreio(): Promise<{ erro?: string; naoLidas?: number; cartas?: Carta[] }> {
  try { const { userId } = await usuario(); return await caixaDeEntrada(userId) } catch (e) { return { erro: (e as Error).message } }
}

/** IA47: traduz a mensagem de erro de uma integração em passos para resolver. Só o texto do erro vai à IA. */
export async function explicarErro(servico: string, erro: string): Promise<{ erro?: string; texto?: string }> {
  try {
    await usuario()
    const r = await geminiJSON<{ texto?: string }>([{ text: `Uma pessoa usa um app pessoal que se integra com ${servico.slice(0, 40)}. A mensagem de erro foi: "${erro.slice(0, 400)}". Explique em português do Brasil, em até 4 frases simples, o que provavelmente aconteceu e o que fazer (por exemplo reconectar a conta). Sem inventar detalhes técnicos. Só JSON {"texto":""}.` }], 20000)
    if (!r.texto) throw new Error('A IA não respondeu.')
    return { texto: r.texto.slice(0, 700) }
  } catch (e) { return { erro: (e as Error).message } }
}

/** IA48: sugere automações pelo que você mais usa. Vão à IA só contagens por área, nunca conteúdo. */
export async function sugerirAutomacoes(): Promise<{ erro?: string; itens?: { titulo: string; como: string }[] }> {
  try {
    const { supabase } = await usuario()
    const areas = ['transacoes', 'tarefas', 'estoque', 'receitas', 'treinos', 'pessoas', 'lugares', 'pecas', 'titulos', 'livros', 'albuns', 'jogos', 'eventos']
    const conta = await Promise.all(areas.map(async t => { const r = await supabase.from(t).select('id', { count: 'exact', head: true }); return `${t}: ${r.count ?? 0}` }))
    const r = await geminiJSON<{ itens?: { titulo?: string; como?: string }[] }>([{ text: `O app Nucleus tem estas automações possíveis: resumo das 8h, alerta de fatura, lembrete de gastos às 21h, aviso de validade no estoque, look do dia às 7h, aviso de episódio novo, atalhos do iPhone (Mercado, Diário, Gasto), backup semanal no Drive, widget do iPhone. Quantidade de registros por área da pessoa: ${conta.join(', ')}. Sugira até 4 automações ou ajustes que valem a pena ligar, ligados às áreas mais usadas, em português do Brasil. Só JSON {"itens":[{"titulo":"","como":"onde ligar, em uma frase"}]}.` }], 20000)
    const itens = (r.itens ?? []).map(i => ({ titulo: String(i.titulo ?? '').slice(0, 80), como: String(i.como ?? '').slice(0, 200) })).filter(i => i.titulo).slice(0, 4)
    if (!itens.length) throw new Error('Sem sugestões agora.')
    return { itens }
  } catch (e) { return { erro: (e as Error).message } }
}
