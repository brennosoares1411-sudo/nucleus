'use server'
// Guarda-roupa, ideias escolhidas: preço da peça (E36) e combinações novas por IA (IA42).
// À IA vão só nome, tipo, cor, estação e ocasião das peças — sem foto e sem nada pessoal.
import { geminiJSON } from '@/lib/gemini'
import { ok, tentar, usuario, uuidOuNull } from '@/lib/mundo-banco'

export async function salvarPreco(id: string, preco: number | null) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const i = uuidOuNull(id)
    if (!i) throw new Error('Peça inválida.')
    const v = preco == null ? null : Math.round(Number(preco) * 100) / 100
    if (v != null && (!Number.isFinite(v) || v < 0 || v > 1e6)) throw new Error('Preço inválido.')
    ok(await supabase.from('pecas').update({ preco: v }).eq('id', i))
  })
}

export type Combinacao = { nome: string; ids: string[]; motivo: string }

export async function combinacoesNovas(ocasiao: string): Promise<{ erro?: string; itens?: Combinacao[] }> {
  try {
    const { supabase } = await usuario()
    const pecas = ok<{ id: string; nome: string; tipo: string; cor_nome: string | null; estacoes: string[]; ocasioes: string[] }[]>(
      await supabase.from('pecas').select('id, nome, tipo, cor_nome, estacoes, ocasioes').eq('rascunho', false).is('saiu_em', null).limit(150)) ?? []
    if (pecas.length < 4) throw new Error('Cadastre mais algumas peças primeiro.')
    const usos = ok<{ pecas: string[] }[]>(await supabase.from('looks_usados').select('pecas').order('data', { ascending: false }).limit(40)) ?? []
    const idx = new Map(pecas.map((p, i) => [p.id, i + 1]))
    const lista = pecas.map((p, i) => `${i + 1}. ${p.nome} (${p.tipo}${p.cor_nome ? `, ${p.cor_nome}` : ''}${p.ocasioes.length ? `; ${p.ocasioes.join('/')}` : ''}${p.estacoes.length ? `; ${p.estacoes.join('/')}` : ''})`).join('\n')
    const feitos = usos.map(u => u.pecas.map(x => idx.get(x)).filter(Boolean).join('+')).filter(Boolean).join(' | ')
    const alvo = ['Casual', 'Trabalho', 'Sair', 'Treino', 'Evento'].includes(ocasiao) ? ocasiao : 'Casual'
    const r = await geminiJSON<{ looks?: { nome?: string; pecas?: number[]; motivo?: string }[] }>([{ text: `Monte 4 combinações NOVAS de roupa para a ocasião "${alvo}" usando só estas peças numeradas:\n${lista}\n\nCombinações já usadas (números das peças): ${feitos || 'nenhuma'}. Não repita nenhuma delas. Cada look precisa de parte de cima + parte de baixo + calçado (acessório e camada opcionais), com cores que combinem. Português do Brasil. Só JSON {"looks":[{"nome":"","pecas":[números],"motivo":"uma frase"}]}.` }], 30000)
    const ids = pecas.map(p => p.id)
    const itens = (r.looks ?? []).map(l => ({
      nome: (l.nome ?? 'Look').toString().slice(0, 50), motivo: (l.motivo ?? '').toString().slice(0, 200),
      ids: [...new Set((l.pecas ?? []).map(n => ids[Number(n) - 1]).filter(Boolean))].slice(0, 6),
    })).filter(l => l.ids.length >= 2).slice(0, 4)
    if (!itens.length) throw new Error('A IA não achou combinações. Tente outra ocasião.')
    return { itens }
  } catch (e) { return { erro: (e as Error).message } }
}
