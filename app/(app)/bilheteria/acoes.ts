'use server'
// Bilheteria (M43): eventos, ingresso (print com QR), setlist (setlist.fm) e turnês dos artistas (Bandsintown).
import { hojeSP } from '@/lib/linguagem'
import { dataFm, lerSetlist, setlistDoFm, turnesDoBandsintown, TIPOS, STATUS, type Turne } from '@/lib/bilheteria'
import { dataOuNull, ok, subirFoto, tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'

const FALTA = 'Falta rodar a migração 0029 no Supabase.'
const traduzir = (m: string) => /bilheteria|does not exist|schema cache/.test(m) ? FALTA : m

export type DadosEvento = {
  id?: string; tipo: string; titulo: string; artista: string; status: string; data: string; hora: string; local: string; lugar_id: string
  preco: number | null; quantidade: number; setor: string; link: string; nota: number | null; texto: string; setlist: string; pessoas: string[]; qr: string | null
  /** data URL nova, null para tirar, undefined para manter. */
  ingresso?: string | null; foto?: string | null
}

export async function salvarEvento(d: DadosEvento) {
  return tentar<{ id: string }>(async () => {
    const { supabase, userId } = await usuario()
    const titulo = texto(d.titulo, 200)
    if (!titulo) throw new Error('Dê um nome ao evento.')
    const antigo = d.id ? (await supabase.from('bilheteria').select('ingresso, foto').eq('id', d.id).single()).data as { ingresso: string | null; foto: string | null } | null : null
    const trocar = async (novo: string | null | undefined, velho: string | null | undefined) => {
      if (novo === undefined) return {}
      const caminho = novo ? await subirFoto(supabase, userId, novo) : null
      if (velho) await supabase.storage.from('mundo').remove([velho])
      return { v: caminho }
    }
    const ing = await trocar(d.ingresso, antigo?.ingresso), fot = await trocar(d.foto, antigo?.foto)
    const linha = {
      titulo, tipo: d.tipo in TIPOS ? d.tipo : 'show', status: d.status in STATUS ? d.status : 'quero', artista: texto(d.artista, 200),
      data: dataOuNull(d.data), hora: /^\d{2}:\d{2}$/.test(d.hora) ? d.hora : null, local: texto(d.local, 300), lugar_id: uuidOuNull(d.lugar_id),
      preco: d.preco != null && d.preco >= 0 && d.preco < 1e6 ? d.preco : null, quantidade: Math.min(20, Math.max(1, Math.round(d.quantidade || 1))),
      setor: texto(d.setor, 120), link: texto(d.link, 600)?.match(/^https?:\/\//) ? texto(d.link, 600) : null,
      nota: d.nota && d.nota >= 1 && d.nota <= 5 ? d.nota : null, texto: texto(d.texto, 4000), setlist: lerSetlist(d.setlist ?? ''),
      pessoas: d.pessoas.filter(uuidOuNull).slice(0, 30), qr: texto(d.qr, 3000),
      ...('v' in ing ? { ingresso: ing.v, ...(ing.v ? {} : { qr: null }) } : {}), ...('v' in fot ? { foto: fot.v } : {}),
    }
    const r = d.id ? await supabase.from('bilheteria').update(linha).eq('id', d.id).select('id').single() : await supabase.from('bilheteria').insert(linha).select('id').single()
    if (r.error) throw new Error(traduzir(r.error.message))
    return { id: r.data.id as string }
  })
}

export async function mudarStatus(id: string, status: string) {
  return tentar(async () => { if (!(status in STATUS)) throw new Error('Status desconhecido.'); const { supabase } = await usuario(); ok(await supabase.from('bilheteria').update({ status }).eq('id', id)) })
}
export async function avaliar(id: string, nota: number) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('bilheteria').update({ nota: nota >= 1 && nota <= 5 ? nota : null }).eq('id', id)) })
}

export async function apagarEvento(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const e = ok<{ ingresso: string | null; foto: string | null }>(await supabase.from('bilheteria').select('ingresso, foto').eq('id', id).single())
    ok(await supabase.from('bilheteria').delete().eq('id', id))
    const soltas = [e.ingresso, e.foto].filter((x): x is string => Boolean(x))
    if (soltas.length) await supabase.storage.from('mundo').remove(soltas)
  })
}

/** Setlist do show no setlist.fm (pede a chave grátis SETLISTFM_API_KEY no servidor). */
export async function buscarSetlist(artista: string, data: string): Promise<{ erro?: string; musicas?: string[]; local?: string | null; url?: string | null }> {
  try {
    await usuario()
    const chave = process.env.SETLISTFM_API_KEY
    if (!chave) return { erro: 'Falta a chave do setlist.fm no servidor (SETLISTFM_API_KEY). É grátis em setlist.fm/settings/api.' }
    if (!artista.trim() || !dataOuNull(data)) return { erro: 'Preencha o artista e a data do show.' }
    const r = await fetch(`https://api.setlist.fm/rest/1.0/search/setlists?artistName=${encodeURIComponent(artista.trim())}&date=${dataFm(data)}&p=1`, { headers: { 'x-api-key': chave, Accept: 'application/json', 'Accept-Language': 'pt' }, signal: AbortSignal.timeout(10000), cache: 'no-store' })
    if (r.status === 404) return { erro: 'O setlist.fm ainda não tem esse show. Alguém da plateia costuma subir em um ou dois dias.' }
    if (!r.ok) return { erro: `O setlist.fm respondeu ${r.status}.` }
    const s = setlistDoFm(await r.json())
    return s ?? { erro: 'O setlist desse show está vazio no setlist.fm.' }
  } catch (e) { return { erro: (e as Error).message } }
}

export async function seguirArtistas(nomes: string[]) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const linhas = [...new Set(nomes.map(n => texto(n, 200)).filter((n): n is string => Boolean(n)))].slice(0, 100).map(nome => ({ nome }))
    if (!linhas.length) throw new Error('Escreva o nome do artista.')
    const r = await supabase.from('bilheteria_artistas').upsert(linhas, { onConflict: 'user_id,nome', ignoreDuplicates: true })
    if (r.error) throw new Error(traduzir(r.error.message))
  })
}
export const deixarArtista = async (id: string) => tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('bilheteria_artistas').delete().eq('id', id)) })

/** Procura as datas de turnê no Bandsintown (pede BANDSINTOWN_APP_ID). Só os lidos há mais de 12 horas, a não ser que peça um. */
export async function lerTurnes(so?: string) {
  return tentar<{ com: number }>(async () => {
    const { supabase } = await usuario()
    const app = process.env.BANDSINTOWN_APP_ID
    if (!app) throw new Error('Falta a chave do Bandsintown no servidor (BANDSINTOWN_APP_ID).')
    const hoje = hojeSP().data
    let q = supabase.from('bilheteria_artistas').select('id, nome, lido_em')
    if (so) q = q.eq('id', so)
    const lista = ok<{ id: string; nome: string; lido_em: string | null }[]>(await q).filter(a => so || !a.lido_em || Date.now() - new Date(a.lido_em).getTime() > 12 * 3600e3).slice(0, 40)
    let com = 0
    for (let i = 0; i < lista.length; i += 5) {
      await Promise.all(lista.slice(i, i + 5).map(async a => {
        let shows: Turne[] = []
        try {
          const r = await fetch(`https://rest.bandsintown.com/artists/${encodeURIComponent(a.nome.replace(/\//g, '%252F'))}/events?app_id=${encodeURIComponent(app)}&date=upcoming`, { signal: AbortSignal.timeout(10000), cache: 'no-store', headers: { Accept: 'application/json' } })
          if (r.ok) shows = turnesDoBandsintown(await r.json(), hoje)
        } catch { /* fica sem datas desta vez */ }
        if (shows.length) com++
        await supabase.from('bilheteria_artistas').update({ shows, lido_em: new Date().toISOString() }).eq('id', a.id)
      }))
    }
    return { com }
  })
}

/** Uma data de turnê vira "quero ir". */
export async function quererTurne(artista: string, t: Turne) {
  return salvarEvento({ tipo: 'show', titulo: artista, artista, status: 'quero', data: t.data.slice(0, 10), hora: t.data.slice(11, 16), local: [t.local, t.cidade].filter(Boolean).join(', '), lugar_id: '',
    preco: null, quantidade: 1, setor: '', link: t.link ?? '', nota: null, texto: '', setlist: '', pessoas: [], qr: null })
}
