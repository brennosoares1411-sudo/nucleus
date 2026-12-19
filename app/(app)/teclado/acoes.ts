'use server'
// Sala de teclado (M18), fase T1: criar (colando a cifra), editar, mudar o nível e apagar músicas.
import { converterCifra } from '@/lib/cifra-site'
import { tomValido } from '@/lib/estudio'
import { comVolta, duracoesValidas, lerCifra, melodiaValida, progressoValido, type Nota } from '@/lib/teclado'
import { hojeSP } from '@/lib/linguagem'
import { somarNoDia } from '@/lib/teclado-pratica'
import { EXEMPLO } from '@/lib/teclado-exemplo'
import { tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'
import { lerLinkRef } from '@/lib/estudio-refs'
import { podeIrAoGemini } from '@/lib/estudio-ia'
import { geminiBusca, geminiJSON } from '@/lib/gemini'
import { idsYoutube, lerMelodiaIA, pedidoMelodiaVideo, pedidoTutoriais } from '@/lib/teclado-video'
import { lerAcordesIA, lerMeta, pedidoAcordes, pedidoMeta } from '@/lib/teclado-ia'
import { juntarAcordes, lerBuscaLrclib, lerLrclib, linhasDaLetra, pedidoAcordesNaLetra, urlBuscaLrclib, urlLrclib, type Achado } from '@/lib/letra-busca'

const FALTA = 'Falta rodar a migração 0047_teclado.sql no Supabase.'
const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => {
  if (r.error) throw new Error(/teclado_|does not exist|schema cache/.test(r.error.message) ? FALTA : r.error.message)
  return r.data as T
}
const idCerto = (v: unknown) => { const id = uuidOuNull(v); if (!id) throw new Error('Música não encontrada.'); return id }
const bpmCerto = (v: unknown) => { const b = Math.round(Number(v) * 10) / 10; if (!Number.isFinite(b) || b < 30 || b > 260) throw new Error('BPM entre 30 e 260.'); return b }
const compassoCerto = (v: unknown) => { const c = Number(v); if (!Number.isInteger(c) || c < 2 || c > 12) throw new Error('Compasso de 2 a 12 tempos.'); return c }
const tomCerto = (v: unknown) => { const t = typeof v === 'string' ? v.trim() : ''; if (!t) return null; const ok = tomValido(t); if (!ok) throw new Error('Tom não reconhecido. Use como na cifra: C, Am, F#m, Bb…'); return ok }
const agora = () => new Date().toISOString()

export type DadosNova = { titulo: string; artista: string; tom: string; bpm: string; compasso: string; cifra: string }

export async function criarMusica(d: DadosNova) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const titulo = texto(d.titulo, 120)
    if (!titulo) throw new Error('Dê um título à música.')
    const letra = converterCifra(String(d.cifra ?? '')).slice(0, 30000)
    const compasso = compassoCerto(d.compasso || 4)
    const n = lerCifra(letra).acordes.length
    const linha = { titulo, artista: texto(d.artista, 120), tom: tomCerto(d.tom), bpm: bpmCerto(d.bpm || 90), compasso, letra, duracoes: duracoesValidas([], n, compasso) }
    return { id: certo<{ id: string }>(await supabase.from('teclado_musicas').insert(linha).select('id').single()).id }
  })
}

export async function criarExemplo() {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    return { id: certo<{ id: string }>(await supabase.from('teclado_musicas').insert({ ...EXEMPLO, estado: 0 }).select('id').single()).id }
  })
}

export type DadosMusica = { titulo: string; artista: string; tom: string; bpm: number; compasso: number; letra: string; duracoes: number[] }

export async function salvarMusica(id: string, d: DadosMusica) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const titulo = texto(d.titulo, 120)
    if (!titulo) throw new Error('Dê um título à música.')
    const compasso = compassoCerto(d.compasso)
    const letra = converterCifra(String(d.letra ?? '')).slice(0, 30000)
    const n = lerCifra(letra).acordes.length
    certo(await supabase.from('teclado_musicas').update({
      titulo, artista: texto(d.artista, 120), tom: tomCerto(d.tom), bpm: bpmCerto(d.bpm), compasso, letra,
      duracoes: duracoesValidas(d.duracoes, n, compasso), mexida_em: agora(),
    }).eq('id', idCerto(id)))
  })
}

export async function salvarMelodia(id: string, melodia: unknown) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('teclado_musicas').update({ melodia: melodiaValida(melodia), mexida_em: agora() }).eq('id', idCerto(id)))
  })
}

export async function mudarEstado(id: string, estado: number) {
  return tentar(async () => {
    if (!Number.isInteger(estado) || estado < 0 || estado > 3) throw new Error('Nível inválido.')
    const { supabase } = await usuario()
    certo(await supabase.from('teclado_musicas').update({ estado, mexida_em: agora() }).eq('id', idCerto(id)))
  })
}

/** Marca que a música foi aberta para tocar (sobe na lista do caderno). */
export async function tocou(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('teclado_musicas').update({ mexida_em: agora() }).eq('id', idCerto(id)))
  })
}

export async function apagarMusica(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('teclado_musicas').delete().eq('id', idCerto(id)))
  })
}

export async function salvarDuracoes(id: string, duracoes: number[]) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const m = certo<{ letra: string; compasso: number }>(await supabase.from('teclado_musicas').select('letra, compasso').eq('id', idCerto(id)).single())
    certo(await supabase.from('teclado_musicas').update({ duracoes: duracoesValidas(duracoes, lerCifra(m.letra).acordes.length, m.compasso), mexida_em: agora() }).eq('id', idCerto(id)))
  })
}

/** Uma volta limpa num trecho, no andamento em que foi tocada (de 0,4 a 1). Devolve o progresso novo. */
export async function registrarVolta(id: string, trecho: string, tempo: number) {
  return tentar<{ progresso: ReturnType<typeof progressoValido> }>(async () => {
    const nome = texto(trecho, 80)
    if (!nome || !Number.isFinite(tempo) || tempo < 0.3 || tempo > 1) throw new Error('Volta inválida.')
    const { supabase } = await usuario()
    const r = await supabase.from('teclado_musicas').select('progresso').eq('id', idCerto(id)).single()
    if (r.error) throw new Error(/progresso/.test(r.error.message) ? 'Falta rodar a migração 0048_teclado_aula.sql no Supabase.' : r.error.message)
    const progresso = comVolta(progressoValido(r.data.progresso), nome, tempo, hojeSP().data)
    certo(await supabase.from('teclado_musicas').update({ progresso, mexida_em: agora() }).eq('id', idCerto(id)))
    return { progresso }
  })
}

// ---------- T4: prática ----------
const FALTA_PRATICA = 'Falta rodar a migração 0049_teclado_pratica.sql no Supabase.'
type BancoU = Awaited<ReturnType<typeof usuario>>['supabase']
async function diaDeHoje(supabase: BancoU) {
  const dia = hojeSP().data
  const r = await supabase.from('teclado_dias').select('segundos, musicas').eq('dia', dia).maybeSingle()
  if (r.error) throw new Error(/teclado_dias|does not exist|schema cache/.test(r.error.message) ? FALTA_PRATICA : r.error.message)
  const musicas = r.data?.musicas && typeof r.data.musicas === 'object' && !Array.isArray(r.data.musicas) ? r.data.musicas as Record<string, number> : {}
  return { dia, segundos: Number(r.data?.segundos) || 0, musicas }
}

/** Soma o que o cronômetro contou (enviado aos poucos, no máximo 1 h por vez). Devolve o total de hoje. */
export async function somarPratica(musica: string | null, segundos: number) {
  return tentar<{ hoje: number }>(async () => {
    if (!Number.isFinite(segundos) || segundos <= 0) return
    const { supabase } = await usuario()
    const d = await diaDeHoje(supabase)
    const novo = somarNoDia(d, uuidOuNull(musica), segundos)
    certo(await supabase.from('teclado_dias').upsert({ dia: d.dia, ...novo }, { onConflict: 'user_id,dia' }))
    return { hoje: novo.segundos }
  })
}

/** "Corrigir os minutos" de hoje, à mão. */
export async function corrigirHoje(minutos: number) {
  return tentar(async () => {
    if (!Number.isFinite(minutos) || minutos < 0 || minutos > 1440) throw new Error('Minutos de 0 a 1440.')
    const { supabase } = await usuario()
    const d = await diaDeHoje(supabase)
    certo(await supabase.from('teclado_dias').upsert({ dia: d.dia, segundos: Math.round(minutos * 60), musicas: d.musicas }, { onConflict: 'user_id,dia' }))
  })
}

// ---------- T5: gravação do mês ----------
/** Liga a fita (que já está na fila do aparelho) à música e ao mês de hoje. */
export async function criarGravacao(d: { musica: string; fita: string; duracao: number }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const duracao = Number(d.duracao)
    const r = await supabase.from('teclado_gravacoes').insert({
      musica_id: idCerto(d.musica), fita_id: idCerto(d.fita), mes: hojeSP().data.slice(0, 7) + '-01',
      duracao: Number.isFinite(duracao) ? Math.min(3600, Math.max(0, Math.round(duracao * 10) / 10)) : null,
    })
    if (r.error) throw new Error(/teclado_gravacoes|does not exist|schema cache/.test(r.error.message) ? 'Falta rodar a migração 0050_teclado_gravacoes.sql no Supabase.' : r.error.message)
  })
}

/** Tira a gravação da música (o áudio sai do Drive pela ação das fitas). */
export async function apagarGravacao(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('teclado_gravacoes').delete().eq('id', idCerto(id)))
  })
}

// ---------- T8: a original (Spotify) e o rascunho de acordes da IA ----------
const FALTA_51 = 'Falta rodar a migração 0051_teclado_original.sql no Supabase.'
const certo51 = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => {
  if (r.error) throw new Error(/original|conferido|schema cache/.test(r.error.message) ? FALTA_51 : r.error.message)
  return r.data as T
}

/** Faixa do Spotify da música e o segundo em que entra o primeiro acorde. Link vazio tira a original. */
export async function salvarOriginal(id: string, link: string, ini: number) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const bruto = String(link ?? '').trim()
    const l = bruto ? lerLinkRef(bruto) : null
    if (bruto && l?.fonte !== 'spotify') throw new Error('Cole o link de uma faixa do Spotify.')
    const s = Math.round(Number(ini) * 100) / 100
    certo51(await supabase.from('teclado_musicas').update({ original: l?.externo ?? null, original_ini: Number.isFinite(s) ? Math.min(3600, Math.max(0, s)) : 0 }).eq('id', idCerto(id)))
  })
}

/** Rascunho de acordes pelo Gemini: vai só título, artista e tom. Entra como "não conferido". */
export async function rascunhoIA(id: string) {
  return tentar<{ acordes: number }>(async () => {
    if (!podeIrAoGemini('titulo')) throw new Error('Isto não pode ir à IA.')
    const { supabase } = await usuario()
    const m = certo<{ titulo: string; artista: string | null; tom: string | null; compasso: number; bpm: number }>(
      await supabase.from('teclado_musicas').select('titulo, artista, tom, compasso, bpm').eq('id', idCerto(id)).single())
    const r = lerAcordesIA(await geminiJSON([{ text: pedidoAcordes(m.titulo, m.artista, m.tom) }], 25000, 0.2), m.compasso)
    if (!r) throw new Error('A IA não conhece esta música (ou não devolveu acordes). Cole a cifra de um site.')
    const muda: Record<string, unknown> = { letra: r.letra, duracoes: r.duracoes, conferido: false, mexida_em: agora() }
    if (!m.tom && r.tom) muda.tom = r.tom
    if (Number(m.bpm) === 90 && r.bpm) muda.bpm = r.bpm
    certo51(await supabase.from('teclado_musicas').update(muda).eq('id', idCerto(id)))
    return { acordes: r.acordes }
  })
}

export async function marcarConferido(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo51(await supabase.from('teclado_musicas').update({ conferido: true }).eq('id', idCerto(id)))
  })
}

/** Letra no LRCLIB (banco aberto de letras para apps; vai só título e artista). */
async function letraDoLrclib(titulo: string, artista: string) {
  try {
    const r = await fetch(urlLrclib(titulo, artista), { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'Nucleus (app pessoal)' } })
    return r.ok ? lerLrclib(await r.json(), artista) : null
  } catch { return null }
}

/** Busca livre no LRCLIB: as músicas com letra (marca os resultados do Spotify; sem Spotify, é a própria lista). */
export async function letrasParaBusca(q: string) {
  return tentar<{ achados: Achado[] }>(async () => {
    await usuario()
    const t = texto(q, 120)
    if (!t || t.length < 2) return { achados: [] }
    try {
      const r = await fetch(urlBuscaLrclib(t), { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'Nucleus (app pessoal)' } })
      return { achados: r.ok ? lerBuscaLrclib(await r.json()) : [] }
    } catch { return { achados: [] } }
  })
}

/** Antes de criar: se há letra, e o tom, o BPM e o compasso (palpite da IA; você pode mudar). */
export async function previaMusica(d: { titulo: string; artista: string }) {
  return tentar<{ linhas: number; tom: string | null; bpm: number | null; compasso: number }>(async () => {
    await usuario()
    const titulo = texto(d.titulo, 120), artista = texto(d.artista, 120)
    if (!titulo || !artista) throw new Error('Música sem título ou artista.')
    const [letra, meta] = await Promise.all([
      letraDoLrclib(titulo, artista),
      podeIrAoGemini('titulo') ? geminiJSON([{ text: pedidoMeta(titulo, artista) }], 12000).then(lerMeta).catch(() => lerMeta(null)) : lerMeta(null),
    ])
    return { linhas: letra ? linhasDaLetra(letra).filter(Boolean).length : 0, ...meta }
  })
}

export type DadosCriar = { titulo: string; artista: string; spotify?: string | null; tom?: string | null; bpm?: number | null; compasso?: number | null }
/** Música escolhida → letra oficial do LRCLIB com os acordes que a IA encaixa em cima (o texto da letra não muda),
 * já ligada à faixa do Spotify. Sem letra: só os acordes por seção. Acordes sempre "não conferidos". */
export async function criarPelaIA(d: DadosCriar) {
  return tentar<{ id: string; comLetra: boolean }>(async () => {
    const { supabase } = await usuario()
    const titulo = texto(d.titulo, 120), artista = texto(d.artista, 120)
    if (!titulo) throw new Error('Música sem título.')
    const tomDado = d.tom ? tomCerto(d.tom) : null
    const compassoDado = d.compasso ? compassoCerto(d.compasso) : null
    const bpmDado = d.bpm ? bpmCerto(d.bpm) : null
    const letraReal = artista ? await letraDoLrclib(titulo, artista) : null
    let linha: Record<string, unknown> | null = null
    if (letraReal) {
      const ls = linhasDaLetra(letraReal)
      const j = juntarAcordes(ls, await geminiJSON([{ text: pedidoAcordesNaLetra(titulo, artista!, ls, tomDado) }], 45000, 0.2).catch(() => null))
      const c = compassoDado ?? j.compasso
      if (j.acordes) linha = { letra: j.letra, tom: tomDado ?? j.tom, bpm: bpmDado ?? j.bpm ?? 90, compasso: c, duracoes: duracoesValidas([], lerCifra(j.letra).acordes.length, c) }
    }
    if (!linha) {
      const c = compassoDado ?? 4
      const a = lerAcordesIA(await geminiJSON([{ text: pedidoAcordes(titulo, artista, tomDado) }], 25000, 0.2), c)
      if (!a) throw new Error('A IA não trouxe os acordes desta música. Crie com "+ música" e cole a cifra de um site.')
      linha = { letra: letraReal ? `${a.letra}\n\n# Letra\n${letraReal}` : a.letra, tom: tomDado ?? a.tom, bpm: bpmDado ?? a.bpm ?? 90, compasso: c, duracoes: a.duracoes }
    }
    const spotify = typeof d.spotify === 'string' && /^[A-Za-z0-9]{22}$/.test(d.spotify) ? d.spotify : null
    const id = certo51<{ id: string }>(await supabase.from('teclado_musicas').insert({ titulo, artista, ...linha, conferido: false, original: spotify }).select('id').single()).id
    return { id, comLetra: Boolean(letraReal) }
  })
}

// ---------- YouTube: tutoriais e melodia tirada de um vídeo ----------
export type Video = { id: string; titulo: string; canal: string | null }
/** Confere no oEmbed público do YouTube que o vídeo existe (a IA às vezes inventa endereços). */
async function videoReal(id: string): Promise<Video | null> {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`, { signal: AbortSignal.timeout(5000) })
    if (!r.ok) return null
    const j = await r.json() as { title?: string; author_name?: string }
    return { id, titulo: texto(j.title, 200) ?? 'Vídeo', canal: texto(j.author_name, 120) }
  } catch { return null }
}

/** O Gemini procura tutoriais no YouTube (busca do Google); só ficam os vídeos que existem de verdade. */
export async function procurarTutoriais(id: string) {
  return tentar<{ videos: Video[] }>(async () => {
    if (!podeIrAoGemini('titulo')) throw new Error('Isto não pode ir à IA.')
    const { supabase } = await usuario()
    const m = certo<{ titulo: string; artista: string | null }>(await supabase.from('teclado_musicas').select('titulo, artista').eq('id', idCerto(id)).single())
    const r = await geminiBusca(pedidoTutoriais(m.titulo, m.artista))
    const ids = idsYoutube([r.texto, ...r.fontes].join('\n'))
    const videos = (await Promise.all(ids.map(videoReal))).filter((v): v is Video => v != null)
    return { videos }
  })
}

const FALTA_52 = 'Falta rodar a migração 0052_teclado_tutorial.sql no Supabase.'
/** Guarda (ou tira, com link vazio) o vídeo da música. */
export async function salvarTutorial(id: string, link: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const bruto = String(link ?? '').trim(), l = bruto ? lerLinkRef(bruto) : null
    if (bruto && l?.fonte !== 'youtube') throw new Error('Cole um link de vídeo do YouTube.')
    const r = await supabase.from('teclado_musicas').update({ tutorial: l?.externo ?? null }).eq('id', idCerto(id))
    if (r.error) throw new Error(/tutorial|schema cache/.test(r.error.message) ? FALTA_52 : r.error.message)
  })
}

/** O Gemini assiste ao vídeo (tutorial ou a música original) e devolve um rascunho da melodia, em batidas. Não salva. */
export async function melodiaDoVideo(id: string, link: string) {
  return tentar<{ melodia: Nota[] }>(async () => {
    if (!podeIrAoGemini('titulo')) throw new Error('Isto não pode ir à IA.')
    const l = lerLinkRef(String(link ?? ''))
    if (l?.fonte !== 'youtube') throw new Error('Escolha ou cole um vídeo do YouTube.')
    const { supabase } = await usuario()
    const m = certo<{ titulo: string; artista: string | null; bpm: number; compasso: number; letra: string }>(
      await supabase.from('teclado_musicas').select('titulo, artista, bpm, compasso, letra').eq('id', idCerto(id)).single())
    const r = await geminiJSON([
      { file_data: { file_uri: `https://www.youtube.com/watch?v=${l.externo}` } },
      { text: pedidoMelodiaVideo(m.titulo, m.artista, Number(m.bpm) || 90, m.compasso, lerCifra(m.letra).acordes) },
    ], 55000, 0.1, process.env.GEMINI_MODELO_VIDEO ?? 'gemini-flash-latest')
    const melodia = lerMelodiaIA(r, Number(m.bpm) || 90)
    if (!melodia.length) throw new Error('A IA não conseguiu tirar a melodia deste vídeo. Tente um tutorial de piano (mão direita clara) ou cante para gravar.')
    return { melodia }
  })
}
