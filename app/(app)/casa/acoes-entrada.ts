'use server'
// Entrada no estoque: nota fiscal (QR da NFC-e, texto colado ou foto), foto de prateleira e modo inventário.
// O Gemini recebe só nomes de itens (sem preço) e fotos de nota ou de prateleira. Da nota guarda-se o valor unitário de cada item (histórico de preço); loja e CPF não.
import { hojeSP } from '@/lib/linguagem'
import { geminiJSON, type Parte } from '@/lib/gemini'
import { lerHtmlNota, lerTextoNota, urlDaNota, type ItemNota } from '@/lib/nota'
import { lugarSugerido, maisDias, normalizar, tipoSugerido, validadeSugerida, type Lugar, type PrefCasa, type TipoEstoque } from '@/lib/casa'
import { dataOuNull, ok, tentar, texto, usuario } from '@/lib/mundo-banco'

export type Entrada = { bruto: string | null; nome: string; quantidade: number; unidade: string; tipo: TipoEstoque; lugar: Lugar; validade: string | null; lembrado?: boolean; dias?: number | null; preco?: number | null; precoUn?: string | null }
type Lembranca = { nome: string; tipo: TipoEstoque; lugar: Lugar; dias?: number | null }
type R<T> = { erro?: string } & Partial<T>

const TIPOS: TipoEstoque[] = ['comida', 'limpeza', 'higiene', 'casa']
const LUGARES: Lugar[] = ['geladeira', 'congelador', 'armario']
const tipoOk = (t: unknown, nome: string): TipoEstoque => TIPOS.includes(t as TipoEstoque) ? t as TipoEstoque : tipoSugerido(nome)
const lugarOk = (l: unknown, nome: string): Lugar => LUGARES.includes(l as Lugar) ? l as Lugar : lugarSugerido(nome)
const erroDe = (e: unknown) => ({ erro: (e as Error).message })

async function lerPref() {
  const { supabase } = await usuario()
  const { data } = await supabase.from('preferencias').select('casa').maybeSingle()
  return (data?.casa ?? {}) as PrefCasa & { nomes?: Record<string, Lembranca> }
}

/** Sem Gemini (sem chave ou no limite): o nome da nota fica legível sem marca de tamanho. */
function nomeSimples(bruto: string) {
  const s = bruto.replace(/\b\d+([.,]\d+)?\s*(kg|g|gr|ml|l|lt|un|und|cx|pct)\b/gi, '').replace(/\s+/g, ' ').trim().toLowerCase()
  return s ? s[0].toUpperCase() + s.slice(1) : bruto
}

function completar(e: Omit<Entrada, 'validade'> & { dias?: number | null }, hoje: string): Entrada {
  const validade = e.tipo !== 'comida' ? null : e.dias && e.dias > 0 ? maisDias(hoje, Math.min(e.dias, 730)) : validadeSugerida(e.nome, e.lugar, hoje)
  return { ...e, validade }
}

/** Nomes da nota → nomes da despensa. Primeiro a memória (o que você já corrigiu antes); o resto vai ao Gemini de uma vez. */
async function preparar(itens: ItemNota[]): Promise<Entrada[]> {
  const hoje = hojeSP().data
  const nomes = (await lerPref()).nomes ?? {}
  const novos = [...new Set(itens.map(i => i.bruto).filter(b => !nomes[normalizar(b)]))].slice(0, 120)
  const limpos = new Map<string, Lembranca>()
  if (novos.length && process.env.GEMINI_API_KEY) {
    try {
      const r = await geminiJSON<{ itens?: { nome?: string; tipo?: string; lugar?: string; dias?: number | null }[] }>([{ text: `Você recebe nomes de itens como aparecem em notas fiscais de supermercado no Brasil (abreviados, com marca e tamanho).
Para cada um, devolva:
- "nome": o nome curto e genérico que uma pessoa usaria na despensa, em português, sem marca, sem tamanho e sem abreviação (ex.: "LT UHT ITAMBE INT 1L" → "Leite integral"; "DET YPE CLASS 500ML" → "Detergente"; "BANANA PRATA KG" → "Banana prata");
- "tipo": comida, limpeza, higiene ou casa;
- "lugar": onde se guarda em casa (geladeira, congelador ou armario; se não for comida, armario);
- "dias": quantos dias costuma durar nesse lugar depois de comprado (só para comida; senão null).
Responda só JSON {"itens":[{"nome":"","tipo":"","lugar":"","dias":0}]}, um por item, na mesma ordem.
Itens:
${novos.map(n => `- ${n}`).join('\n')}` }], 30000)
      r.itens?.forEach((x, i) => {
        const b = novos[i]; if (!b || !x?.nome?.trim()) return
        const nome = x.nome.trim().slice(0, 80)
        limpos.set(b, { nome, tipo: tipoOk(x.tipo, nome), lugar: lugarOk(x.lugar, nome), dias: typeof x.dias === 'number' ? Math.round(x.dias) : null })
      })
    } catch { /* sem Gemini agora: segue com o nome simples, e a revisão corrige */ }
  }
  return itens.map(i => {
    const lembrado = nomes[normalizar(i.bruto)]
    const l = lembrado ?? limpos.get(i.bruto) ?? (() => { const nome = nomeSimples(i.bruto); return { nome, tipo: tipoSugerido(nome), lugar: lugarSugerido(nome), dias: null } })()
    return completar({ preco: i.preco ?? null, precoUn: i.precoUn ?? null, bruto: i.bruto, nome: l.nome, quantidade: i.quantidade, unidade: i.unidade, tipo: l.tipo, lugar: l.lugar, dias: l.dias, lembrado: Boolean(lembrado) }, hoje)
  })
}

/** QR code da NFC-e: o servidor abre a página da Fazenda e lê a tabela de itens. */
export async function notaPorQr(conteudo: string): Promise<R<{ itens: Entrada[] }>> {
  try {
    await usuario()
    const url = urlDaNota(conteudo)
    if (!url) throw new Error('Esse QR não é de nota fiscal (NFC-e).')
    const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', 'Accept-Language': 'pt-BR' } })
      .catch(() => null)
    if (!r?.ok) throw new Error('O site da Fazenda não respondeu. Tente "Colar o texto" ou "Foto da nota".')
    const bytes = await r.arrayBuffer()
    const charset = /charset=([\w-]+)/i.exec(r.headers.get('content-type') ?? '')?.[1] ?? 'utf-8'
    let html = new TextDecoder(charset).decode(bytes)
    if (/�/.test(html) && charset.toLowerCase() === 'utf-8') html = new TextDecoder('iso-8859-1').decode(bytes)
    const itens = lerHtmlNota(html)
    if (!itens.length) throw new Error('Não achei os itens na página da Fazenda (às vezes ela pede um código). Tente "Colar o texto" ou "Foto da nota".')
    return { itens: await preparar(itens) }
  } catch (e) { return erroDe(e) }
}

/** Texto copiado da página da nota. */
export async function notaPorTexto(t: string): Promise<R<{ itens: Entrada[] }>> {
  try {
    await usuario()
    const itens = lerTextoNota(t.slice(0, 60000))
    if (!itens.length) throw new Error('Não achei itens nesse texto. Copie a página inteira da nota (com "Qtde." e "UN").')
    return { itens: await preparar(itens) }
  } catch (e) { return erroDe(e) }
}

const imagem = (dataUrl: string): Parte => {
  const m = dataUrl.match(/^data:(image\/[\w+.-]+);base64,(.+)$/)
  if (!m) throw new Error('Foto em formato desconhecido.')
  return { inline_data: { mime_type: m[1], data: m[2] } }
}

/** Foto do cupom (plano B): o Gemini lê só os produtos e as quantidades. */
export async function notaPorFoto(fotos: string[]): Promise<R<{ itens: Entrada[] }>> {
  try {
    await usuario()
    if (!process.env.GEMINI_API_KEY) throw new Error('Ler foto precisa do Gemini (GEMINI_API_KEY).')
    const r = await geminiJSON<{ itens?: { bruto?: string; quantidade?: number; unidade?: string }[] }>([{ text: `Fotos de um cupom fiscal de supermercado no Brasil (pode ser uma parte por foto, em ordem).
Liste cada produto comprado com a descrição exatamente como está escrita, a quantidade e a unidade (UN ou KG).
Ignore preços, totais, descontos, impostos, forma de pagamento e dados da loja ou do cliente.
Responda só JSON {"itens":[{"bruto":"","quantidade":1,"unidade":"UN"}]}.` }, ...fotos.slice(0, 4).map(imagem)], 50000)
    const itens = lerTextoNota((r.itens ?? []).filter(i => i.bruto?.trim()).map(i => `${i.bruto} (Código: 0)\nQtde.:${String(i.quantidade ?? 1).replace('.', ',')} UN: ${i.unidade ?? 'UN'}`).join('\n'))
    if (!itens.length) throw new Error('Não consegui ler itens na foto. Tente com mais luz, o cupom esticado e uma parte por foto.')
    return { itens: await preparar(itens) }
  } catch (e) { return erroDe(e) }
}

/** Foto de prateleira (estoque inicial): o que dá para reconhecer, já com nome de despensa. */
export async function lerPrateleira(fotos: string[], lugar: Lugar | 'limpeza'): Promise<R<{ itens: Entrada[] }>> {
  try {
    await usuario()
    if (!process.env.GEMINI_API_KEY) throw new Error('Ler foto precisa do Gemini (GEMINI_API_KEY).')
    const onde = { geladeira: 'uma geladeira', congelador: 'um congelador', armario: 'um armário de cozinha', limpeza: 'um armário de limpeza, higiene ou área de serviço' }[lugar]
    const r = await geminiJSON<{ itens?: { nome?: string; quantidade?: number; tipo?: string }[] }>([{ text: `Fotos de ${onde} de uma casa no Brasil.
Liste os produtos que dá para reconhecer, com nome curto e genérico em português (sem marca; ex.: "Leite integral", "Detergente", "Arroz"),
quantas embalagens aparecem e o tipo (comida, limpeza, higiene ou casa). Não invente o que não dá para ver; junte embalagens iguais.
Responda só JSON {"itens":[{"nome":"","quantidade":1,"tipo":""}]}.` }, ...fotos.slice(0, 4).map(imagem)], 50000)
    const hoje = hojeSP().data
    const itens = (r.itens ?? []).filter(i => i.nome?.trim()).slice(0, 80).map(i => {
      const nome = i.nome!.trim().slice(0, 80), tipo = tipoOk(i.tipo, nome)
      return completar({ bruto: null, nome, quantidade: Math.max(1, Math.round(Number(i.quantidade) || 1)), unidade: 'un', tipo, lugar: lugar === 'limpeza' ? 'armario' : lugar }, hoje)
    })
    if (!itens.length) throw new Error('Não reconheci nada na foto. Tente mais perto e com luz.')
    return { itens }
  } catch (e) { return erroDe(e) }
}

/** Guarda no estoque (somando ao que já existe com o mesmo nome) e lembra a tradução do nome da nota.
 *  tirarDaLista: o que bate com a lista do mercado sai de lá (você acabou de comprar). */
export async function guardarEntrada(itens: Entrada[], tirarDaLista = true) {
  return tentar<{ guardados: number; daLista: number }>(async () => {
    const { supabase } = await usuario()
    const validos = itens.filter(i => texto(i.nome)).slice(0, 300)
    if (!validos.length) throw new Error('Nada para guardar.')
    const estoque = ok<{ id: string; nome: string; quantidade: number; unidade: string; tipo: TipoEstoque }[]>(await supabase.from('estoque').select('id, nome, quantidade, unidade, tipo'))
    const agora = new Date().toISOString()
    for (const i of validos) {
      const nome = texto(i.nome, 120)!, tipo = tipoOk(i.tipo, nome), lugar = lugarOk(i.lugar, nome)
      const q = Number(i.quantidade) > 0 ? Number(i.quantidade) : 1, unidade = texto(i.unidade, 12) ?? 'un'
      const existe = estoque.find(e => normalizar(e.nome) === normalizar(nome) && e.tipo === tipo)
      if (existe) {
        const nova = (existe.unidade === unidade ? Number(existe.quantidade) : 0) + q
        ok(await supabase.from('estoque').update({ quantidade: nova, unidade, lugar, validade: dataOuNull(i.validade), estado: 'ok', atualizado_em: agora }).eq('id', existe.id))
        existe.quantidade = nova; existe.unidade = unidade
      } else {
        const novo = ok<{ id: string }>(await supabase.from('estoque').insert({ nome, quantidade: q, unidade, lugar, tipo, validade: tipo === 'comida' ? dataOuNull(i.validade) : null }).select('id').single())
        estoque.push({ id: novo.id, nome, quantidade: q, unidade, tipo })
      }
    }
    // Histórico de preço: o valor unitário da nota, uma linha por item por dia (comprar de novo no mesmo dia troca o valor).
    const hoje = hojeSP().data
    const comPreco = validos.filter(i => Number(i.preco) > 0)
    if (comPreco.length) {
      await supabase.from('precos_item').delete().eq('data', hoje).in('nome', comPreco.map(i => normalizar(i.nome)))
      ok(await supabase.from('precos_item').insert(comPreco.map(i => ({ nome: normalizar(i.nome), rotulo: texto(i.nome, 120)!, data: hoje, valor: Math.round(Number(i.preco) * 100) / 100, unidade: texto(i.precoUn, 8) ?? 'un' }))))
    }
    // Memória: nome da nota → nome, tipo e lugar que você confirmou (vale para as próximas notas).
    const brutos = validos.filter(i => i.bruto)
    if (brutos.length) {
      const pref = await lerPref()
      const nomes = { ...(pref.nomes ?? {}) }
      for (const i of brutos) nomes[normalizar(i.bruto!)] = { nome: i.nome.trim().slice(0, 80), tipo: tipoOk(i.tipo, i.nome), lugar: lugarOk(i.lugar, i.nome), dias: i.dias ?? null }
      ok(await supabase.from('preferencias').upsert({ casa: { ...pref, nomes }, atualizado_em: agora }))
    }
    let daLista = 0
    if (tirarDaLista) {
      const lista = ok<{ id: string; nome: string }[]>(await supabase.from('mercado').select('id, nome').eq('feito', false))
      const comprados = validos.map(i => normalizar(i.nome))
      const sair = lista.filter(m => { const n = normalizar(m.nome); return comprados.some(c => c === n || c.startsWith(`${n} `) || n.startsWith(`${c} `)) }).map(m => m.id)
      if (sair.length) { ok(await supabase.from('mercado').delete().in('id', sair)); daLista = sair.length }
    }
    return { guardados: validos.length, daLista }
  })
}
