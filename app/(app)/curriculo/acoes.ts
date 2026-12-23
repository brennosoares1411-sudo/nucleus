'use server'
// Currículo: a base, os certificados da pasta do Drive e as vagas (análise, versão e carta pelo Gemini, sempre a pedido).
import { geminiJSON } from '@/lib/gemini'
import { listarPasta } from '@/lib/drive'
import { hojeSP } from '@/lib/linguagem'
import { acessoLeitura } from '@/lib/curriculo-servidor'
import { dataOuNull, lerTudo, ok, tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'
import { baseVazia, ESTADOS, fontes, juntarRespostas, legivel, lerAnalise, lerBase, lerCarta, lerFrase, lerVersao, material, pastaDoLink, pedidoAnalise, pedidoCarta, pedidoFrase, pedidoImportar, pedidoVersao, porNaBase, responder, semContato, type Analise, type Base, type Certificado, type Idioma, type Opcao, type Resposta, type Versao } from '@/lib/curriculo'

type Banco = Awaited<ReturnType<typeof usuario>>['supabase']
const trazer = (m: string) => { throw new Error(/curriculo_|schema cache/.test(m) ? 'Falta rodar a migração 0059 no Supabase.' : m) }
const certo = <T,>(r: { error: { message: string } | null; data?: unknown }) => r.error ? trazer(r.error.message) as never : r.data as T

/** O modelo melhor primeiro; se ele estiver sem cota ou fora do ar, o leve, enquanto ainda há tempo. */
async function perguntar(pedido: string) {
  const ini = Date.now()
  try { return await geminiJSON<unknown>([{ text: pedido }], 50000, 0.3, 'gemini-flash-latest') } catch (e) {
    const sobra = 55000 - (Date.now() - ini)
    if (sobra < 12000) throw new Error('O Gemini demorou demais. Tente de novo.', { cause: e })
    return geminiJSON<unknown>([{ text: pedido }], sobra, 0.3)
  }
}

export async function salvarBase(b: Base) {
  return tentar(async () => { const { supabase, userId } = await usuario(); certo(await supabase.from('curriculo_base').upsert({ user_id: userId, dados: lerBase(b), atualizado_em: new Date().toISOString() })) })
}

/** Texto de um currículo → base, para revisar antes de salvar. Os contatos já saíram no aparelho; aqui é a segunda peneira. */
export async function organizarTexto(cv: string, nome: string): Promise<{ erro?: string; base?: Base }> {
  try {
    await usuario()
    const t = texto(cv, 20000)
    if (!t || t.length < 80) throw new Error('O arquivo quase não tem texto. Cole o currículo no campo.')
    const r = await perguntar(pedidoImportar(semContato(t, nome))) as Record<string, unknown>
    const b = lerBase({ ...r, perfil: { titulo: r?.titulo } })
    if (baseVazia(b)) throw new Error('O Gemini não reconheceu um currículo nesse texto.')
    return { base: b }
  } catch (e) { return { erro: (e as Error).message } }
}

// ---------- Certificados ----------
export async function definirPasta(link: string) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const pasta = pastaDoLink(link)
    if (!pasta) throw new Error('Cole o link da pasta do Drive (drive.google.com/drive/folders/…).')
    certo(await supabase.from('curriculo_base').upsert({ user_id: userId, pasta_id: pasta, pasta_lida_em: null }))
  })
}

/** Compara a pasta com a lista: arquivo novo entra, arquivo trocado volta a ser lido, o que saiu da pasta fica marcado. */
export async function lerPasta() {
  return tentar<{ novos: number; total: number }>(async () => {
    const { supabase, userId } = await usuario()
    const pasta = certo<{ pasta_id: string | null } | null>(await supabase.from('curriculo_base').select('pasta_id').maybeSingle())?.pasta_id
    if (!pasta) throw new Error('Escolha a pasta dos certificados.')
    const noDrive = await listarPasta(await acessoLeitura(userId), pasta)
    const antes = new Map((await lerTudo<{ id: string; drive_id: string; modificado_em: string | null; estado: string }>((de, ate) => supabase.from('curriculo_certificados').select('id, drive_id, modificado_em, estado').order('id').range(de, ate))).map(c => [c.drive_id, c]))
    let novos = 0
    const linhas = noDrive.map(a => {
      const v = antes.get(a.id), igual = v && (!a.modificado || !v.modificado_em || new Date(a.modificado).getTime() === new Date(v.modificado_em).getTime())
      if (!v) novos++
      return { user_id: userId, drive_id: a.id, arquivo: a.nome.slice(0, 300), pasta: a.pasta.slice(0, 300), mime: a.mime.slice(0, 120), modificado_em: a.modificado, sumiu: false, estado: igual || v?.estado === 'fora' ? v!.estado : legivel(a.mime) ? 'novo' : 'fora' }
    })
    for (let k = 0; k < linhas.length; k += 200) certo(await supabase.from('curriculo_certificados').upsert(linhas.slice(k, k + 200), { onConflict: 'user_id,drive_id' }))
    const aqui = new Set(noDrive.map(a => a.id)), sairam = [...antes.values()].filter(c => !aqui.has(c.drive_id)).map(c => c.id)
    for (let k = 0; k < sairam.length; k += 100) certo(await supabase.from('curriculo_certificados').update({ sumiu: true }).in('id', sairam.slice(k, k + 100)))
    certo(await supabase.from('curriculo_base').update({ pasta_lida_em: new Date().toISOString() }).eq('user_id', userId))
    return { novos, total: noDrive.length }
  })
}

export type DadosCertificado = { id: string; titulo: string; instituicao: string; data: string | null; horas: number | null }
const campos = (d: DadosCertificado) => ({ titulo: texto(d.titulo, 300) ?? '', instituicao: texto(d.instituicao, 200) ?? '', data: dataOuNull(d.data), horas: d.horas != null && d.horas > 0 && d.horas <= 20000 ? d.horas : null })
/** O que o aparelho leu dos arquivos; fica "para conferir". Só mexe em quem ainda está "novo". */
export async function guardarLidos(lidos: DadosCertificado[]) {
  try {
    const { supabase } = await usuario()
    await Promise.all(lidos.slice(0, 20).filter(l => uuidOuNull(l.id)).map(async l => certo(await supabase.from('curriculo_certificados').update({ ...campos(l), estado: 'conferir' }).eq('id', l.id).eq('estado', 'novo'))))
    return {}
  } catch (e) { return { erro: (e as Error).message } }
}
export async function salvarCertificado(d: DadosCertificado) {
  return tentar(async () => {
    const { supabase } = await usuario(), c = campos(d)
    if (!c.titulo) throw new Error('Dê um nome ao certificado.')
    certo(await supabase.from('curriculo_certificados').update({ ...c, estado: 'certo' }).eq('id', d.id))
  })
}
export async function estadoDosCertificados(ids: string[], estado: 'certo' | 'conferir' | 'fora' | 'novo') {
  return tentar(async () => {
    if (!['certo', 'conferir', 'fora', 'novo'].includes(estado)) throw new Error('Estado desconhecido.')
    const { supabase } = await usuario(), v = ids.filter(uuidOuNull).slice(0, 1000)
    for (let k = 0; k < v.length; k += 100) certo(await supabase.from('curriculo_certificados').update({ estado }).in('id', v.slice(k, k + 100)))
  })
}

// ---------- Vagas ----------
async function tudoDaVaga(supabase: Banco, id: string) {
  const [v, b, cs] = await Promise.all([
    supabase.from('curriculo_vagas').select('id, cargo, empresa, texto, analise, versao').eq('id', id).single(),
    supabase.from('curriculo_base').select('dados').maybeSingle(),
    lerTudo<Certificado>((de, ate) => supabase.from('curriculo_certificados').select('id, drive_id, arquivo, pasta, mime, titulo, instituicao, data, horas, estado, sumiu').eq('estado', 'certo').order('data', { ascending: false, nullsFirst: false }).order('id').range(de, ate)),
  ])
  const vaga = certo<{ id: string; cargo: string; empresa: string; texto: string; analise: Analise | null; versao: Versao | null }>(v), base = lerBase(certo<{ dados: unknown } | null>(b)?.dados)
  if (baseVazia(base)) throw new Error('Preencha a sua base antes: é dela que sai o currículo.')
  const certs = cs.slice(0, 200).map(c => ({ ...c, horas: c.horas == null ? null : Number(c.horas) }))
  return { vaga, base, certs, ...material(base, certs), validos: fontes(base, certs), vagaTexto: semContato(vaga.texto) }
}

export async function criarVaga(d: { texto: string; link: string }) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario(), t = typeof d.texto === 'string' ? d.texto.trim().slice(0, 20000) : ''
    if (t.length < 60) throw new Error('Cole o texto da vaga inteiro: requisitos e atividades.')
    const link = texto(d.link, 2000)
    return { id: certo<{ id: string }>(await supabase.from('curriculo_vagas').insert({ texto: t, link: link?.match(/^https?:\/\//) ? link : null }).select('id').single()).id }
  })
}
export async function analisarVaga(id: string) {
  return tentar<{ analise: Analise }>(async () => {
    const { supabase } = await usuario(), d = await tudoDaVaga(supabase, id)
    const ja = (d.vaga.analise?.perguntas ?? []).filter(p => p.estado === 'guardada' || p.estado === 'nao').map(p => semContato(`${p.pergunta} ${p.estado === 'nao' ? 'Não tem.' : p.frase}`, d.base.perfil.nome))
    const analise = juntarRespostas(lerAnalise(await perguntar(pedidoAnalise(d.vagaTexto, d.texto, ja)), d.refs, d.validos), d.vaga.analise)
    if (!analise.requisitos.length) throw new Error('O Gemini não achou requisitos nesse texto. Confira se a vaga foi colada inteira.')
    certo(await supabase.from('curriculo_vagas').update({ analise, ...(!d.vaga.cargo && { cargo: analise.cargo }), ...(!d.vaga.empresa && { empresa: analise.empresa }) }).eq('id', id))
    return { analise }
  })
}
const baseDoBanco = async (supabase: Banco) => lerBase(certo<{ dados: unknown } | null>(await supabase.from('curriculo_base').select('dados').maybeSingle())?.dados)
/** Resposta a uma pergunta da IA: entra na base e atualiza o requisito da vaga. */
export async function responderPergunta(id: string, pergunta: string, r: Resposta) {
  return tentar<{ base: Base; analise: Analise }>(async () => {
    const { supabase, userId } = await usuario()
    const [base, v] = await Promise.all([baseDoBanco(supabase), supabase.from('curriculo_vagas').select('analise').eq('id', id).single()])
    const analise = certo<{ analise: Analise | null }>(v).analise
    if (!analise) throw new Error('Compare a vaga com a sua base antes.')
    const n = responder(base, analise, pergunta, r)
    if (n.base !== base) certo(await supabase.from('curriculo_base').upsert({ user_id: userId, dados: n.base, atualizado_em: new Date().toISOString() }))
    certo(await supabase.from('curriculo_vagas').update({ analise: n.analise }).eq('id', id))
    return n
  })
}
/** Suas palavras → frase de currículo, para você conferir. Não salva nada. */
export async function escreverFrase(d: { pergunta: string; resposta: string; onde: string; requisito?: string; original?: string; idioma: Idioma }): Promise<{ erro?: string; opcao?: Opcao | 'nao' }> {
  try {
    const { supabase } = await usuario(), nome = (await baseDoBanco(supabase)).perfil.nome, l = (s: unknown, max: number) => semContato(texto(s, max) ?? '', nome)
    const opcao = lerFrase(await perguntar(pedidoFrase({ pergunta: l(d.pergunta, 300), resposta: l(d.resposta, 1000), onde: l(d.onde, 300), requisito: l(d.requisito, 300) || undefined, original: l(d.original, 700) || undefined, idioma: d.idioma === 'en' ? 'en' : 'pt' })))
    return opcao ? { opcao } : { erro: 'O Gemini não devolveu a frase.' }
  } catch (e) { return { erro: (e as Error).message } }
}
/** O fato de uma frase melhorada na folha também fica na base. */
export async function guardarFato(onde: string, fato: string) {
  return tentar<{ base: Base; ponto: string }>(async () => {
    const { supabase, userId } = await usuario(), n = porNaBase(await baseDoBanco(supabase), onde, fato)
    certo(await supabase.from('curriculo_base').upsert({ user_id: userId, dados: n.base, atualizado_em: new Date().toISOString() }))
    return { base: n.base, ponto: n.ponto }
  })
}
export async function montarCurriculo(id: string, idioma: Idioma, pedido: string) {
  return tentar<{ versao: Versao }>(async () => {
    const { supabase } = await usuario(), d = await tudoDaVaga(supabase, id), i: Idioma = idioma === 'en' ? 'en' : 'pt'
    const novos = (d.vaga.analise?.perguntas ?? []).flatMap(p => p.ponto && d.validos.has(p.ponto) ? [p.ponto] : [])
    const versao = lerVersao(await perguntar(pedidoVersao(d.vagaTexto, d.texto, i, semContato(texto(pedido, 600) ?? '', d.base.perfil.nome), novos)), i, d.base, d.certs, d.refs, d.validos)
    if (!versao.resumo.texto && !versao.habilidades.length) throw new Error('O Gemini devolveu um currículo vazio. Tente de novo.')
    if (d.vaga.versao?.idioma === i) versao.carta = d.vaga.versao.carta ?? []
    certo(await supabase.from('curriculo_vagas').update({ versao }).eq('id', id))
    return { versao }
  })
}
export async function escreverCarta(id: string, idioma: Idioma, pedido: string) {
  return tentar<{ carta: Versao['carta'] }>(async () => {
    const { supabase } = await usuario(), d = await tudoDaVaga(supabase, id)
    const carta = lerCarta(await perguntar(pedidoCarta(d.vagaTexto, d.texto, idioma === 'en' ? 'en' : 'pt', semContato(texto(pedido, 600) ?? '', d.base.perfil.nome))), d.refs, d.validos)
    if (!carta.length) throw new Error('O Gemini devolveu uma carta vazia. Tente de novo.')
    return { carta } // a tela junta à versão aberta e salva
  })
}
export async function salvarVersao(id: string, versao: Versao) {
  return tentar(async () => {
    if (JSON.stringify(versao).length > 100_000) throw new Error('O currículo ficou grande demais.')
    const { supabase } = await usuario(); certo(await supabase.from('curriculo_vagas').update({ versao }).eq('id', id))
  })
}
export async function mudarVaga(id: string, d: { cargo?: string; empresa?: string; estado?: string }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const m: Record<string, unknown> = {}
    if (d.cargo !== undefined) m.cargo = texto(d.cargo, 200) ?? ''
    if (d.empresa !== undefined) m.empresa = texto(d.empresa, 200) ?? ''
    if (d.estado !== undefined) {
      if (!(d.estado in ESTADOS)) throw new Error('Andamento desconhecido.')
      m.estado = d.estado
      if (d.estado === 'enviada') m.enviada_em = hojeSP().data
      if (d.estado === 'montando') m.enviada_em = null
    }
    certo(await supabase.from('curriculo_vagas').update(m).eq('id', id))
  })
}
export async function apagarVaga(id: string) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('curriculo_vagas').delete().eq('id', id)) })
}
