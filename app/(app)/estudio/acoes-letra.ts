'use server'
// Estúdio (M2), fase S2: estrutura (blocos), letra, elisões desfeitas, rascunho e versões.
import { bpmValido, ehTipoBloco, ESTRUTURA_PADRAO, fotoDaLetra, mesmaFoto, nomeNovo, sessaoAcabou, TIPOS_BLOCO, tomValido, versoesParaApagar, type FotoLetra, type TipoBloco } from '@/lib/estudio'
import { hojeSP } from '@/lib/linguagem'
import { tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'
import { lerTexto, reconciliar } from '@/lib/letra-texto'
import { tomBemol, transporLetra, transporTom } from '@/lib/teoria'

const FALTA = 'Falta rodar a migração 0039_estudio_letra.sql no Supabase.'
const traduzir = (m: string) => /estudio_(blocos|versoes|rascunho)|letra_em|does not exist|schema cache/.test(m) ? FALTA : m
const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => { if (r.error) throw new Error(traduzir(r.error.message)); return r.data as T }
const idCerto = (v: unknown) => { const id = uuidOuNull(v); if (!id) throw new Error('Item não encontrado.'); return id }
const inteiro = (v: unknown, min: number, max: number, padrao: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : padrao }
const agora = () => new Date().toISOString()

type Banco = Awaited<ReturnType<typeof usuario>>['supabase']
type BlocoFoto = { id: string; nome: string; letra: string; repete_de: string | null; ordem: number }

const blocosDe = async (supabase: Banco, musica: string) =>
  certo<BlocoFoto[]>(await supabase.from('estudio_blocos').select('id, nome, letra, repete_de, ordem').eq('musica_id', musica))
const mexerMusica = (supabase: Banco, musica: string, mudar: Record<string, unknown> = {}) =>
  supabase.from('estudio_musicas').update({ mexida_em: agora(), ...mudar }).eq('id', musica)

/** Guarda a foto da letra se ela mudou desde a última versão. Automáticas velhas ficam uma por dia. */
async function guardarFoto(supabase: Banco, musica: string, nome: string | null, foto?: FotoLetra) {
  const f = foto ?? fotoDaLetra(await blocosDe(supabase, musica))
  if (!nome) {
    if (!f.length) return false
    const ult = certo<{ foto: FotoLetra }[]>(await supabase.from('estudio_versoes').select('foto').eq('musica_id', musica).order('criada_em', { ascending: false }).limit(1))
    if (ult.length && mesmaFoto(ult[0].foto, f)) return false
  }
  certo(await supabase.from('estudio_versoes').insert({ musica_id: musica, nome, foto: f }))
  if (!nome) {
    const vs = certo<{ id: string; nome: string | null; criada_em: string }[]>(await supabase.from('estudio_versoes').select('id, nome, criada_em').eq('musica_id', musica).is('nome', null))
    const sair = versoesParaApagar(vs, hojeSP().data)
    if (sair.length) certo(await supabase.from('estudio_versoes').delete().in('id', sair))
  }
  return true
}

// ---------- estrutura ----------
export type DadosBloco = { id?: string; musica_id: string; tipo: string; nome: string; compassos: number; batidas: number; energia: number; repete_de: string | null; tom: string; bpm: string }

export async function salvarBloco(d: DadosBloco) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const musica = idCerto(d.musica_id)
    if (!ehTipoBloco(d.tipo)) throw new Error('Tipo de bloco inválido.')
    if (d.tom?.trim() && !tomValido(d.tom)) throw new Error('Tom do bloco não reconhecido (C, Am, F#m…).')
    if (d.bpm?.trim() && !bpmValido(d.bpm)) throw new Error('BPM do bloco entre 20 e 300.')
    const id = uuidOuNull(d.id)
    let repete = uuidOuNull(d.repete_de)
    if (repete) {
      const alvo = certo<{ repete_de: string | null; musica_id: string }>(await supabase.from('estudio_blocos').select('repete_de, musica_id').eq('id', repete).single())
      if (repete === id || alvo.musica_id !== musica) repete = null
      else if (alvo.repete_de) repete = alvo.repete_de // repete sempre o original
      if (id && repete) {
        const repetidoPorOutros = certo<{ id: string }[]>(await supabase.from('estudio_blocos').select('id').eq('repete_de', id).limit(1))
        if (repetidoPorOutros.length) throw new Error('Outros blocos repetem este; ele não pode repetir outro.')
      }
    }
    const linha = {
      tipo: d.tipo as TipoBloco, nome: texto(d.nome, 60) ?? 'Bloco', compassos: inteiro(d.compassos, 1, 256, 8), batidas: inteiro(d.batidas, 1, 16, 4),
      energia: inteiro(d.energia, 1, 5, 3), repete_de: repete, tom: tomValido(d.tom), bpm: bpmValido(d.bpm),
    }
    if (id) certo(await supabase.from('estudio_blocos').update(linha).eq('id', id))
    const novo = id ? null : certo<{ id: string }>(await supabase.from('estudio_blocos').insert({ ...linha, musica_id: musica, ordem: await fimDaEstrutura(supabase, musica) }).select('id').single())
    await mexerMusica(supabase, musica)
    return { id: id ?? novo!.id }
  })
}
async function fimDaEstrutura(supabase: Banco, musica: string) {
  const r = certo<{ ordem: number }[]>(await supabase.from('estudio_blocos').select('ordem').eq('musica_id', musica).order('ordem', { ascending: false }).limit(1))
  return r.length ? r[0].ordem + 1 : 0
}

/** Bloco novo rápido do tipo (nome sugerido). Refrão novo repete o primeiro refrão, se houver. */
export async function novoBloco(musica: string, tipo: string) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const mid = idCerto(musica)
    if (!ehTipoBloco(tipo)) throw new Error('Tipo de bloco inválido.')
    const existentes = certo<{ id: string; tipo: string; repete_de: string | null; compassos: number; ordem: number }[]>(await supabase.from('estudio_blocos').select('id, tipo, repete_de, compassos, ordem').eq('musica_id', mid).order('ordem'))
    const original = tipo === 'refrao' || tipo === 'hook' ? existentes.find(b => b.tipo === tipo && !b.repete_de) : undefined
    const r = certo<{ id: string }>(await supabase.from('estudio_blocos').insert({
      musica_id: mid, tipo, nome: original ? TIPOS_BLOCO[tipo][0] : nomeNovo(tipo, existentes),
      compassos: original?.compassos ?? (tipo === 'intro' || tipo === 'outro' || tipo === 'pre' ? 4 : 8),
      energia: tipo === 'refrao' || tipo === 'drop' ? 4 : tipo === 'intro' || tipo === 'outro' ? 1 : 2,
      repete_de: original?.id ?? null, ordem: existentes.length ? existentes[existentes.length - 1].ordem + 1 : 0,
    }).select('id').single())
    await mexerMusica(supabase, mid)
    return { id: r.id }
  })
}

export async function estruturaPadrao(musica: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const mid = idCerto(musica)
    const ja = certo<{ id: string }[]>(await supabase.from('estudio_blocos').select('id').eq('musica_id', mid).limit(1))
    if (ja.length) throw new Error('A música já tem estrutura.')
    const ids: string[] = []
    for (const [ordem, b] of ESTRUTURA_PADRAO.entries()) {
      const r = certo<{ id: string }>(await supabase.from('estudio_blocos').insert({ musica_id: mid, ordem, tipo: b.tipo, nome: b.nome, compassos: b.compassos, energia: b.energia, repete_de: b.repete != null ? ids[b.repete] : null }).select('id').single())
      ids.push(r.id)
    }
    await mexerMusica(supabase, mid)
  })
}

/** Nova ordem da estrutura (lista de ids). */
export async function ordenarBlocos(musica: string, ids: string[]) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const mid = idCerto(musica)
    const validos = new Set(certo<{ id: string }[]>(await supabase.from('estudio_blocos').select('id').eq('musica_id', mid)).map(b => b.id))
    const lista = ids.filter(id => validos.has(id))
    await Promise.all(lista.map(async (id, ordem) => certo(await supabase.from('estudio_blocos').update({ ordem }).eq('id', id))))
    await mexerMusica(supabase, mid)
  })
}

export async function apagarBloco(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const bid = idCerto(id)
    const b = certo<{ musica_id: string; letra: string }>(await supabase.from('estudio_blocos').select('musica_id, letra').eq('id', bid).single())
    // quem repetia este bloco fica com uma cópia da letra
    const copias = certo<{ id: string }[]>(await supabase.from('estudio_blocos').select('id').eq('repete_de', bid))
    if (copias.length) certo(await supabase.from('estudio_blocos').update({ letra: b.letra, repete_de: null }).in('id', copias.map(c => c.id)))
    if (b.letra.trim()) await guardarFoto(supabase, b.musica_id, null)
    certo(await supabase.from('estudio_blocos').delete().eq('id', bid))
    await mexerMusica(supabase, b.musica_id)
  })
}

// ---------- letra ----------
/**
 * Salva a letra inteira escrita como um texto só ("# Refrão" começa um bloco).
 * Blocos casam pelo nome e pela posição; os que sumiram do texto saem. Mesma regra de sessão das versões.
 */
export async function salvarTexto(musica: string, txt: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const mid = idCerto(musica)
    if (txt.length > 100000) throw new Error('Letra longa demais.')
    const secoes = lerTexto(txt)
    if (secoes.length > 80) throw new Error('Blocos demais (máx. 80).')
    if (secoes.some(x => x.letra.length > 20000)) throw new Error('Um bloco passou do tamanho máximo.')
    const existentes = certo<(BlocoFoto & { tipo: string })[]>(await supabase.from('estudio_blocos').select('id, nome, tipo, letra, repete_de, ordem').eq('musica_id', mid))
    const plano = reconciliar(secoes, existentes, () => crypto.randomUUID())
    const mudou = plano.criar.length || plano.apagar.length || plano.manter.some(m => {
      const e = existentes.find(x => x.id === m.id)!
      return e.nome !== m.nome || e.letra !== m.letra || e.ordem !== m.ordem || e.repete_de !== m.repete_de
    })
    if (!mudou) return
    const m = certo<{ letra_em: string | null }>(await supabase.from('estudio_musicas').select('letra_em').eq('id', mid).single())
    if (sessaoAcabou(m.letra_em)) await guardarFoto(supabase, mid, null)
    // primeiro solta as repetições (um bloco pode passar a repetir um que ainda vai ser criado)
    const soltar = plano.manter.filter(x => existentes.find(e => e.id === x.id)!.repete_de).map(x => x.id)
    if (soltar.length) certo(await supabase.from('estudio_blocos').update({ repete_de: null }).in('id', soltar))
    if (plano.criar.length) certo(await supabase.from('estudio_blocos').insert(plano.criar.map(c => ({ ...c, repete_de: null, musica_id: mid,
      compassos: c.tipo === 'intro' || c.tipo === 'outro' || c.tipo === 'pre' ? 4 : 8, energia: c.tipo === 'refrao' || c.tipo === 'drop' ? 4 : c.tipo === 'intro' || c.tipo === 'outro' ? 1 : 2 }))))
    if (plano.apagar.length) certo(await supabase.from('estudio_blocos').delete().in('id', plano.apagar))
    await Promise.all([...plano.manter, ...plano.criar.filter(c => c.repete_de)].map(async x => certo(await supabase.from('estudio_blocos')
      .update({ nome: x.nome, letra: x.letra, ordem: x.ordem, repete_de: x.repete_de }).eq('id', x.id))))
    certo(await mexerMusica(supabase, mid, { letra_em: agora() }))
  })
}

/** Transpõe a música de vez: os acordes de todos os blocos, o tom da música e o dos blocos. Guarda uma versão antes. */
export async function gravarTransposicao(musica: string, n: number) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const mid = idCerto(musica), passos = Math.round(Number(n)) % 12
    if (!passos) return
    const m = certo<{ tom: string | null }>(await supabase.from('estudio_musicas').select('tom').eq('id', mid).single())
    const bl = certo<{ id: string; letra: string; tom: string | null }[]>(await supabase.from('estudio_blocos').select('id, letra, tom').eq('musica_id', mid))
    await guardarFoto(supabase, mid, null)
    const novoTom = m.tom ? transporTom(m.tom, passos) : null
    const bemol = novoTom ? tomBemol(novoTom) : undefined
    await Promise.all(bl.map(async b => certo(await supabase.from('estudio_blocos')
      .update({ letra: transporLetra(b.letra, passos, bemol), tom: b.tom ? transporTom(b.tom, passos) : null }).eq('id', b.id))))
    certo(await mexerMusica(supabase, mid, { tom: novoTom ?? m.tom, letra_em: agora() }))
  })
}

/** Salva a letra de um bloco. Se a última edição foi há mais de 10 min, a sessão anterior vira versão antes. */
export async function salvarLetra(bloco: string, letra: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const bid = idCerto(bloco)
    if (letra.length > 20000) throw new Error('Letra longa demais para um bloco.')
    const b = certo<{ musica_id: string; letra: string; repete_de: string | null }>(await supabase.from('estudio_blocos').select('musica_id, letra, repete_de').eq('id', bid).single())
    if (b.repete_de) throw new Error('Este bloco repete outro; edite o original.')
    if (b.letra === letra) return
    const m = certo<{ letra_em: string | null }>(await supabase.from('estudio_musicas').select('letra_em').eq('id', b.musica_id).single())
    if (sessaoAcabou(m.letra_em)) await guardarFoto(supabase, b.musica_id, null)
    certo(await supabase.from('estudio_blocos').update({ letra: letra.replace(/\r/g, '') }).eq('id', bid))
    certo(await mexerMusica(supabase, b.musica_id, { letra_em: agora() }))
  })
}

/** Liga/desliga a elisão entre a palavra `i` e a seguinte numa linha (guardado pelo texto da linha). */
export async function alternarElisao(bloco: string, linha: string, i: number) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const bid = idCerto(bloco), k = linha.slice(0, 500), n = inteiro(i, 0, 999, 0)
    const b = certo<{ elisoes: Record<string, number[]>; letra: string }>(await supabase.from('estudio_blocos').select('elisoes, letra').eq('id', bid).single())
    const linhas = new Set(b.letra.split('\n').map(l => l.slice(0, 500)))
    const atual = Object.fromEntries(Object.entries(b.elisoes ?? {}).filter(([l]) => linhas.has(l))) // limpa linhas que não existem mais
    const lista = atual[k] ?? []
    atual[k] = lista.includes(n) ? lista.filter(x => x !== n) : [...lista, n].sort((a, c) => a - c)
    if (!atual[k].length) delete atual[k]
    certo(await supabase.from('estudio_blocos').update({ elisoes: atual }).eq('id', bid))
  })
}

// ---------- rascunho ----------
export async function salvarRascunho(musica: string, txt: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const mid = idCerto(musica)
    if (txt.length > 50000) throw new Error('Rascunho longo demais.')
    certo(await supabase.from('estudio_rascunho').upsert({ musica_id: mid, texto: txt, mexido_em: agora() }))
  })
}

// ---------- versões ----------
/** Fecha a sessão de escrita (saiu da página ou 10 min parado): guarda uma versão automática se mudou. */
export async function fecharSessao(musica: string) {
  return tentar<{ guardou: boolean }>(async () => {
    const { supabase } = await usuario()
    return { guardou: await guardarFoto(supabase, idCerto(musica), null) }
  })
}

export async function marcarVersao(musica: string, nome: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const n = texto(nome, 80)
    if (!n) throw new Error('Dê um nome à versão.')
    await guardarFoto(supabase, idCerto(musica), n)
  })
}

export async function renomearVersao(id: string, nome: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('estudio_versoes').update({ nome: texto(nome, 80) }).eq('id', idCerto(id)))
  })
}

export async function apagarVersao(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('estudio_versoes').delete().eq('id', idCerto(id)))
  })
}

/** Volta a letra para uma versão. A de agora vira uma versão automática antes, para não perder nada. */
export async function restaurarVersao(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const v = certo<{ musica_id: string; foto: FotoLetra }>(await supabase.from('estudio_versoes').select('musica_id, foto').eq('id', idCerto(id)).single())
    await guardarFoto(supabase, v.musica_id, null)
    const blocos = await blocosDe(supabase, v.musica_id)
    const naFoto = new Map(v.foto.map(b => [b.id, b.letra]))
    // blocos que existem: letra da versão (ou vazia, se na versão não tinham letra); os que sumiram voltam no fim
    await Promise.all(blocos.filter(b => !b.repete_de).map(async b => certo(await supabase.from('estudio_blocos').update({ letra: naFoto.get(b.id) ?? '' }).eq('id', b.id))))
    const sumidos = v.foto.filter(f => !blocos.some(b => b.id === f.id))
    let ordem = blocos.reduce((m, b) => Math.max(m, b.ordem), -1) + 1
    for (const s of sumidos) certo(await supabase.from('estudio_blocos').insert({ musica_id: v.musica_id, tipo: 'livre', nome: s.nome.slice(0, 60) || 'Bloco', letra: s.letra, ordem: ordem++ }))
    certo(await mexerMusica(supabase, v.musica_id, { letra_em: agora() }))
  })
}
