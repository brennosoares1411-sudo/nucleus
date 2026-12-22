'use server'
// Teclado · a aula: ler o vídeo por partes com o Gemini, explicar, responder e guardar as correções.
// Vai para a IA só o link público, título, artista, acordes e a pergunta escrita. Nada do microfone nem das gravações.
import { aulaValida, encaixarParte, lerEstrutura, lerExplicar, lerParteIA, lerResposta, pedidoEstrutura, pedidoExplicar, pedidoParte, pedidoPergunta, trocarAcordeNaLetra, type Aula, type Contexto, type Passo } from '@/lib/aula'
import { podeIrAoGemini } from '@/lib/estudio-ia'
import { lerLinkRef } from '@/lib/estudio-refs'
import { geminiJSON, type Parte } from '@/lib/gemini'
import { tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'
import { duracoesValidas, lerCifra, linhaDoTempo, melodiaValida, totalDe, trechosDe } from '@/lib/teclado'
import { escreverAcorde, lerAcorde } from '@/lib/teoria'
import { duracaoReal, videoReal } from '@/lib/youtube-video'

const erroBanco = (m: string) => /aula|esquerda|schema cache/.test(m) ? 'Falta rodar a migração 0056_estudio_lyra_aula.sql no Supabase.' : m
const agora = () => new Date().toISOString()

/** Tenta o modelo melhor e, se ele recusar na hora (limite ou fora do ar), o leve. */
async function perguntar(partes: Parte[], ms: number, calor = 0, leve = false): Promise<unknown> {
  if (!podeIrAoGemini('titulo')) throw new Error('Isto não pode ir à IA.')
  const t0 = Date.now()
  try {
    if (leve) return await geminiJSON(partes, ms, calor)
    try { return await geminiJSON(partes, ms, calor, 'gemini-flash-latest') } catch (e) {
      if (Date.now() - t0 > ms / 3 || /sem chave/.test((e as Error).message)) throw e
      return await geminiJSON(partes, ms - (Date.now() - t0), calor)
    }
  } catch (e) {
    const m = (e as Error).message, motivo = (e as Error).cause
    if (/abort|timeout/i.test(m)) throw new Error('A IA demorou demais. Tente de novo.')
    if (/Gemini (400|403|404)/.test(m)) throw new Error(`O Gemini recusou o pedido.${typeof motivo === 'string' && motivo ? ` Ele disse: "${motivo}"` : ` Código ${m.slice(7, 10)}.`}`)
    if (/JSON|Unexpected/.test(m)) throw new Error('A resposta da IA veio pela metade. Tente de novo.')
    throw e
  }
}
const video = (id: string, corte?: { t0: number; t1: number }): Parte => ({ file_data: { file_uri: `https://www.youtube.com/watch?v=${id}` }, video_metadata: corte ? { start_offset: `${Math.round(corte.t0 * 10) / 10}s`, end_offset: `${Math.round(corte.t1 * 10) / 10}s`, fps: 2 } : undefined })

async function abrir(id: string) {
  const { supabase } = await usuario(), certo = uuidOuNull(id)
  if (!certo) throw new Error('Música não encontrada.')
  const r = await supabase.from('teclado_musicas').select('*').eq('id', certo).single()
  if (r.error) throw new Error(erroBanco(r.error.message))
  const m = r.data, letra = String(m.letra ?? ''), acordes = lerCifra(letra).acordes, compasso = Number(m.compasso) || 4
  const banco = { letra, duracoes: duracoesValidas(m.duracoes, acordes.length, compasso), melodia: melodiaValida(m.melodia), esquerda: melodiaValida(m.esquerda) }
  const aula: Aula = aulaValida(m.aula) ?? { versao: 1, fonte: 'cifra', video: null, partes: [] }
  const gravar = async (muda: Record<string, unknown>) => { const g = await supabase.from('teclado_musicas').update({ ...muda, mexida_em: agora() }).eq('id', certo); if (g.error) throw new Error(erroBanco(g.error.message)) }
  return { m: { titulo: String(m.titulo), artista: m.artista as string | null, tom: m.tom as string | null, bpm: Number(m.bpm) || 90, compasso }, banco, aula, gravar }
}
function contextoDe({ m, banco }: Awaited<ReturnType<typeof abrir>>, nome: string): Contexto {
  const c = lerCifra(banco.letra), ev = linhaDoTempo(c.acordes, banco.duracoes), ts = trechosDe(c, ev, totalDe(ev, banco.melodia)), tr = ts.find(t => t.nome === nome) ?? ts[ts.length - 1]
  if (!tr) throw new Error('Esta parte ainda não tem acordes.')
  const na = (b: number) => b >= tr.ini && b < tr.fim
  return { ...m, nome, acordes: ev.filter(e => na(e.b)), melodia: banco.melodia.filter(n => na(n.b)) }
}

/** Assiste ao vídeo, acha a música e as partes e já cria a aula (as notas vêm depois, parte por parte). */
export async function criarAula(link: string) {
  return tentar<{ id: string; titulo: string; partes: string[] }>(async () => {
    const { supabase } = await usuario()
    const l = lerLinkRef(String(link ?? ''))
    if (l?.fonte !== 'youtube') throw new Error('Cole um link de vídeo do YouTube.')
    const [v, duracao] = await Promise.all([videoReal(l.externo), duracaoReal(l.externo)])
    if (!v) throw new Error('Não achei este vídeo. Ele precisa ser público.')
    const e = lerEstrutura(await perguntar([video(v.id), { text: pedidoEstrutura(v.titulo, duracao) }], 53000), v.titulo, duracao)
    if (!e) throw new Error('A IA não achou partes tocadas neste vídeo. Tente outro.')
    const aula: Aula = { versao: 1, fonte: e.fonte, video: v.id, partes: e.partes }
    const r = await supabase.from('teclado_musicas').insert({ titulo: e.titulo, artista: e.artista || null, tom: e.tom, bpm: e.bpm, compasso: e.compasso, letra: '', conferido: false, tutorial: v.id, aula }).select('id').single()
    if (r.error) throw new Error(erroBanco(r.error.message))
    return { id: r.data.id as string, titulo: e.titulo, partes: e.partes.map(p => p.nome) }
  })
}

/** Lê uma parte do vídeo: acordes, melodia, mão esquerda e as explicações. `outroJeito`: a 2ª tentativa, com o vídeo
 *  inteiro e o modelo leve, para quando o corte do trecho é recusado ou demora. */
export async function lerParte(id: string, nome: string, outroJeito = false) {
  return tentar(async () => {
    const x = await abrir(id), i = x.aula.partes.findIndex(p => p.nome === nome), p = x.aula.partes[i]
    if (!p || !x.aula.video) throw new Error('Esta parte não vem de um vídeo.')
    const l = lerParteIA(await perguntar([video(x.aula.video, outroJeito ? undefined : p), { text: pedidoParte({ ...x.m, fonte: x.aula.fonte }, p, outroJeito) }], 55000, 0, outroJeito), p, x.m.bpm, x.m.compasso)
    if (!l) throw new Error(`Não consegui ler ${nome}. Tente de novo ou monte à mão.`)
    // relê a música: outra parte pode ter entrado enquanto a IA pensava
    const y = await abrir(id), n = encaixarParte(y.banco, y.aula.partes.map(q => q.nome), i, l)
    await y.gravar({ ...n, conferido: false, aula: { ...y.aula, partes: y.aula.partes.map(q => q.nome === nome ? { ...q, bpm: l.bpm, batidas: l.batidas, tempos: l.tempos, exato: false, textos: l.textos } : q) } })
  })
}

/** Escreve as explicações de uma parte a partir das notas dela (músicas que nasceram da cifra). */
export async function explicarParte(id: string, nome: string) {
  return tentar(async () => {
    const x = await abrir(id), textos = lerExplicar(await perguntar([{ text: pedidoExplicar(contextoDe(x, nome)) }], 40000, .3))
    if (!Object.keys(textos).length) throw new Error('A IA não explicou desta vez. Tente de novo.')
    const tem = x.aula.partes.some(p => p.nome === nome), nova = { nome, t0: 0, t1: 0, bpm: null, batidas: 0, tempos: [], exato: false, textos }
    await x.gravar({ aula: { ...x.aula, partes: tem ? x.aula.partes.map(p => p.nome === nome ? { ...p, textos } : p) : [...x.aula.partes, nova] } })
  })
}

export async function perguntarAula(id: string, nome: string, passo: Passo, pergunta: string) {
  return tentar<{ resposta: string; teclas: number[] }>(async () => {
    const q = texto(pergunta, 500)
    if (!q) throw new Error('Escreva a pergunta.')
    const r = lerResposta(await perguntar([{ text: pedidoPergunta(contextoDe(await abrir(id), nome), passo === 1 || passo === 2 ? passo : 0, q) }], 30000, .3))
    if (!r) throw new Error('A IA não respondeu desta vez. Tente de novo.')
    return r
  })
}

/** Correção feita nas teclas: troca as notas de uma das mãos. */
export async function corrigirNotas(id: string, mao: 'melodia' | 'esquerda', notas: unknown) {
  return tentar(async () => { const x = await abrir(id); await x.gravar({ [mao === 'esquerda' ? 'esquerda' : 'melodia']: melodiaValida(notas) }) })
}
export async function trocarAcorde(id: string, k: number, acorde: string) {
  return tentar(async () => {
    const a = lerAcorde(String(acorde).trim())
    if (!a || !Number.isInteger(k) || k < 0) throw new Error('Acorde não reconhecido. Use como na cifra: C, Am, F#m.')
    const x = await abrir(id)
    await x.gravar({ letra: trocarAcordeNaLetra(x.banco.letra, k, escreverAcorde(a)) })
  })
}

/** Resultado de "Ouvir com precisão": as notas da parte e os acordes que o som desmentiu. */
export async function salvarOuvido(id: string, nome: string, d: { melodia: unknown; esquerda: unknown; acordes: { k: number; acorde: string }[] }) {
  return tentar(async () => {
    const x = await abrir(id), c = lerCifra(x.banco.letra), ev = linhaDoTempo(c.acordes, x.banco.duracoes), tr = trechosDe(c, ev, totalDe(ev, x.banco.melodia)).find(t => t.nome === nome)
    if (!tr) throw new Error('Esta parte ainda não tem acordes.')
    const junta = (v: typeof x.banco.melodia, da: unknown) => { const n = melodiaValida(da).filter(q => q.b >= tr.ini && q.b < tr.fim); return n.length ? melodiaValida([...v.filter(q => q.b < tr.ini || q.b >= tr.fim), ...n]) : v }
    const letra = (Array.isArray(d.acordes) ? d.acordes : []).slice(0, 200).reduce((l, a) => lerAcorde(String(a?.acorde)) && Number.isInteger(a.k) ? trocarAcordeNaLetra(l, a.k, String(a.acorde)) : l, x.banco.letra)
    const partes = x.aula.partes.map(p => p.nome === nome ? { ...p, exato: true } : p)
    await x.gravar({ letra, melodia: junta(x.banco.melodia, d.melodia), esquerda: junta(x.banco.esquerda, d.esquerda), aula: { ...x.aula, partes }, ...(partes.every(p => p.exato) ? { conferido: true } : {}) })
  })
}
