// Gemini olhando fotos de roupa (permitido: fotos de roupa podem ir ao Gemini; nada pessoal vai junto).
// Só sugere; a revisão do usuário decide. Até 8 fotos por chamada para gastar pouco do limite grátis.
import { geminiJSON, type Parte } from '@/lib/gemini'
import { ESTACOES, OCASIOES, TIPOS, type Tipo } from '@/lib/guarda-roupa'

export type Palpite = { tipo: Tipo | null; nome: string | null; cor: string | null; cor_nome: string | null; estacoes: string[]; ocasioes: string[]; material: string | null; duvida: string | null }

const PEDIDO = `Cada imagem é uma peça do guarda-roupa de um homem (roupa, calçado, acessório ou perfume), em ordem.
Responda só JSON: {"pecas": [um objeto por imagem, na mesma ordem]}, cada objeto:
{"tipo": um de ${JSON.stringify(Object.keys(TIPOS))}, "nome": nome curto em português (ex.: "Camisa linho branca"),
 "cor": cor principal em hex "#rrggbb", "cor_nome": nome da cor em português, "estacoes": subconjunto de ${JSON.stringify(ESTACOES)},
 "ocasioes": subconjunto de ${JSON.stringify(OCASIOES)}, "material": material provável ou null, "duvida": o que conferir, ou null}
Use "outro" se não reconhecer. Perfume: tente ler o nome no frasco.`

export async function palpitarPecas(fotos: { mime: string; base64: string }[]): Promise<Palpite[]> {
  const saida: Palpite[] = []
  for (let i = 0; i < fotos.length; i += 8) {
    const lote = fotos.slice(i, i + 8)
    const partes: Parte[] = [{ text: PEDIDO }, ...lote.map(f => ({ inline_data: { mime_type: f.mime, data: f.base64 } }))]
    const r = await geminiJSON<{ pecas?: Record<string, unknown>[] }>(partes, 40000)
    lote.forEach((_, k) => saida.push(limpar(r.pecas?.[k] ?? {})))
  }
  return saida
}

function limpar(x: Record<string, unknown>): Palpite {
  const tipo = typeof x.tipo === 'string' && x.tipo in TIPOS ? x.tipo as Tipo : null
  const lista = (v: unknown, ok: readonly string[]) => Array.isArray(v) ? v.filter((s): s is string => ok.includes(s as string)) : []
  const txt = (v: unknown, max = 60) => typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null
  return { tipo, nome: txt(x.nome), cor: typeof x.cor === 'string' && /^#[0-9a-f]{6}$/i.test(x.cor) ? x.cor.toLowerCase() : null, cor_nome: txt(x.cor_nome, 30),
    estacoes: lista(x.estacoes, ESTACOES), ocasioes: lista(x.ocasioes, OCASIOES), material: txt(x.material, 40), duvida: txt(x.duvida, 120) }
}
