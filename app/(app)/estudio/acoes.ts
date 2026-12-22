'use server'
// Estúdio: músicas, projetos e links. As etapas e o checklist saíram da tela; as tabelas continuam no banco.
import { bpmValido, caminhoDaw, CORES_PROJETO, estrelasCertas, STATUS, TIPOS_PROJETO, tomValido } from '@/lib/estudio'
import { corValida } from '@/lib/cor-musica'
import { tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'

const FALTA = 'Falta rodar a migração 0038_estudio.sql no Supabase.'
const FALTA_56 = 'Falta rodar a migração 0056_estudio_lyra_aula.sql no Supabase.'
const traduzir = (m: string) => /status|estrelas|conceito|'tipo'|anexos_url_check/.test(m) ? FALTA_56 : /'cor'|\.cor /.test(m) ? 'Para escolher a cor, rode a migração 0055_cor_da_musica.sql no Supabase.' : /estudio_|does not exist|schema cache/.test(m) ? FALTA : m
const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => { if (r.error) throw new Error(traduzir(r.error.message)); return r.data as T }
const idCerto = (v: unknown) => { const id = uuidOuNull(v); if (!id) throw new Error('Item não encontrado.'); return id }
const agora = () => new Date().toISOString()
type Banco = Awaited<ReturnType<typeof usuario>>['supabase']

// ---------- músicas ----------
/** Música nova, já com a primeira parte vazia para escrever. */
export async function novaMusica(d: { titulo?: string; projeto_id?: string | null } = {}) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const projeto_id = uuidOuNull(d.projeto_id)
    const ordem = projeto_id ? await fimDoProjeto(supabase, projeto_id) : 0
    return { id: certo<{ id: string }>(await supabase.from('estudio_musicas').insert({ titulo: texto(d.titulo, 120) ?? 'Sem nome', projeto_id, ordem }).select('id').single()).id }
  })
}

export type MudancaMusica = { titulo?: string; cor?: string; projeto_id?: string | null; tom?: string; bpm?: string; sem_tempo?: boolean; status?: string; estrelas?: number }
/** Muda só o que veio. */
export async function mudarMusica(id: string, d: MudancaMusica) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const mid = idCerto(id), m: Record<string, unknown> = {}
    if ('titulo' in d) { m.titulo = texto(d.titulo, 120); if (!m.titulo) throw new Error('Dê um nome à música.') }
    if ('cor' in d) { m.cor = corValida(d.cor); if (!m.cor) throw new Error('Cor inválida.') }
    if (d.tom != null) { m.tom = tomValido(d.tom); if (d.tom.trim() && !m.tom) throw new Error('Tom não reconhecido. Use como na cifra: C, Am, F#m, Bb…') }
    if ('sem_tempo' in d) m.sem_tempo = Boolean(d.sem_tempo)
    if (d.bpm != null) { m.bpm = d.sem_tempo ? null : bpmValido(d.bpm); if (d.bpm.trim() && !d.sem_tempo && !m.bpm) throw new Error('BPM entre 20 e 300.') }
    if (d.status != null) { if (!Object.hasOwn(STATUS, d.status)) throw new Error('Status desconhecido.'); m.status = d.status }
    if (d.estrelas != null) m.estrelas = estrelasCertas(d.estrelas)
    if ('projeto_id' in d) { m.projeto_id = uuidOuNull(d.projeto_id); m.ordem = m.projeto_id ? await fimDoProjeto(supabase, m.projeto_id as string) : 0 }
    certo(await supabase.from('estudio_musicas').update({ ...m, mexida_em: agora() }).eq('id', mid))
  })
}
async function fimDoProjeto(supabase: Banco, projeto: string) {
  const r = certo<{ ordem: number }[]>(await supabase.from('estudio_musicas').select('ordem').eq('projeto_id', projeto).order('ordem', { ascending: false }).limit(1))
  return r.length ? r[0].ordem + 1 : 0
}

/** Leva tudo de uma música (áudios, letra, rascunho, versões, referências, links, mural) para o fim de outra e tira a que ficou vazia. */
export async function juntarMusicas(de: string, para: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const a = idCerto(de), b = idCerto(para)
    if (a === b) throw new Error('Escolha outra música.')
    certo(await supabase.from('estudio_musicas').select('id').eq('id', b).single())
    const ult = certo<{ ordem: number }[]>(await supabase.from('estudio_blocos').select('ordem').eq('musica_id', b).order('ordem', { ascending: false }).limit(1))
    const blocos = certo<{ id: string; ordem: number }[]>(await supabase.from('estudio_blocos').select('id, ordem').eq('musica_id', a).order('ordem'))
    const base = ult.length ? ult[0].ordem + 1 : 0
    // cada passo confere o erro antes do próximo: a música antiga só sai quando nada mais está nela
    for (const [i, x] of blocos.entries()) certo(await supabase.from('estudio_blocos').update({ musica_id: b, ordem: base + i }).eq('id', x.id))
    for (const t of ['estudio_fitas', 'estudio_versoes', 'estudio_referencias', 'estudio_anexos', 'mural_paredes']) certo(await supabase.from(t).update({ musica_id: b }).eq('musica_id', a))
    const rs = certo<{ musica_id: string; texto: string }[]>(await supabase.from('estudio_rascunho').select('musica_id, texto').in('musica_id', [a, b]))
    const ra = rs.find(x => x.musica_id === a)?.texto.trim(), rb = rs.find(x => x.musica_id === b)?.texto.trim()
    if (ra) certo(await supabase.from('estudio_rascunho').upsert({ musica_id: b, texto: [rb, ra].filter(Boolean).join('\n\n').slice(0, 50000), mexido_em: agora() }))
    certo(await supabase.from('estudio_musicas').update({ mexida_em: agora() }).eq('id', b))
    certo(await supabase.from('estudio_musicas').delete().eq('id', a))
  })
}

export async function apagarMusica(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('estudio_musicas').delete().eq('id', idCerto(id)))
  })
}

// ---------- projetos ----------
export async function salvarProjeto(d: { id?: string; nome: string; cor?: string; tipo?: string; musicas?: string[] }) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const nome = texto(d.nome, 80)
    if (!nome) throw new Error('Dê um nome ao projeto.')
    const cor = CORES_PROJETO.find(c => c === d.cor)
    const tipo = TIPOS_PROJETO.find(t => t === d.tipo)
    let id = uuidOuNull(d.id)
    if (id) certo(await supabase.from('estudio_projetos').update({ nome, ...(cor && { cor }), ...(tipo && { tipo }) }).eq('id', id))
    else {
      const ult = certo<{ ordem: number }[]>(await supabase.from('estudio_projetos').select('ordem').order('ordem', { ascending: false }).limit(1))
      id = certo<{ id: string }>(await supabase.from('estudio_projetos').insert({ nome, cor: cor ?? CORES_PROJETO[0], ...(tipo && { tipo }), ordem: ult.length ? ult[0].ordem + 1 : 0 }).select('id').single()).id
    }
    if (!d.musicas) return { id }
    // As músicas escolhidas, na ordem da lista, viram as faixas; as que saíram ficam "Sem projeto".
    const escolhidas = [...new Set(d.musicas.map(uuidOuNull).filter((x): x is string => Boolean(x)))].slice(0, 100)
    const atuais = certo<{ id: string }[]>(await supabase.from('estudio_musicas').select('id').eq('projeto_id', id))
    const sairam = atuais.map(m => m.id).filter(m => !escolhidas.includes(m))
    if (sairam.length) certo(await supabase.from('estudio_musicas').update({ projeto_id: null, ordem: 0 }).in('id', sairam))
    await Promise.all(escolhidas.map(async (m, ordem) => certo(await supabase.from('estudio_musicas').update({ projeto_id: id, ordem }).eq('id', m))))
    return { id }
  })
}

export async function salvarConceito(id: string, conceito: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('estudio_projetos').update({ conceito: String(conceito ?? '').slice(0, 50000) }).eq('id', idCerto(id)))
  })
}

export async function apagarProjeto(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('estudio_projetos').delete().eq('id', idCerto(id)))
  })
}

// ---------- anexos ----------
export async function novoAnexo(musica: string, nome: string, url: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const mid = idCerto(musica), daw = caminhoDaw(url), u = daw ?? url.trim()
    if (!daw && (!/^https?:\/\/\S+$/i.test(u) || u.length > 2000)) throw new Error('Cole o caminho de um .flp ou .als, ou um link que comece com http.')
    const n = texto(nome, 120) ?? daw?.split(/[\\/]/).pop()?.slice(0, 120) ?? (() => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return 'Link' } })()
    certo(await supabase.from('estudio_anexos').insert({ musica_id: mid, nome: n, url: u }))
    certo(await supabase.from('estudio_musicas').update({ mexida_em: agora() }).eq('id', mid))
  })
}

export async function apagarAnexo(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('estudio_anexos').delete().eq('id', idCerto(id)))
  })
}
