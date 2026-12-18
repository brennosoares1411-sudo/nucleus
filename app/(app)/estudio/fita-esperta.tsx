'use client'
// Estúdio · S7, a fita esperta: tom e BPM achados no aparelho (tracejados até você confirmar), toque no ritmo,
// "sem tempo fixo", aparar e marcadores (o original nunca muda), WAV para o FL Studio e a letra cantada pelo Gemini (a pedido).
import { useRef, useState } from 'react'
import { Check, Copy, Download, FileText, Sparkles, Wand2 } from 'lucide-react'
import { useRodar } from '../mundo-comum'
import { TONS, nomeTom } from '@/lib/estudio'
import { tapTempo } from '@/lib/bpm'
import type { Fita } from './dados'
import { ajustarFita, levarAoRascunho, salvarAnalise, type AjusteFita } from './acoes-fitas'
import { analisar, audioDaFita, baixarWav, decodificar } from './analise'
import { noBanco } from './fita-acoes'
import { Player } from './fita-visual'

type Extra = Pick<Fita, 'tom' | 'tom_alt' | 'tom_ok' | 'bpm' | 'bpm_alt' | 'bpm_ok' | 'sem_tempo' | 'aparar_ini' | 'aparar_fim' | 'marcadores' | 'analisada'>
const bpmTexto = (b: number) => String(Math.round(b * 10) / 10).replace('.', ',')

export function FitaEsperta({ f, noDrive, extraPronto = true }: { f: Fita; noDrive: boolean; extraPronto?: boolean }) {
  const { rodar, avisar } = useRodar()
  const [x, setX] = useState<Extra>(() => ({ tom: f.tom, tom_alt: f.tom_alt, tom_ok: f.tom_ok, bpm: f.bpm, bpm_alt: f.bpm_alt, bpm_ok: f.bpm_ok,
    sem_tempo: f.sem_tempo, aparar_ini: f.aparar_ini, aparar_fim: f.aparar_fim, marcadores: f.marcadores, analisada: f.analisada }))
  const [fazendo, setFazendo] = useState<null | 'detectar' | 'wav' | 'letra'>(null)
  const [letra, setLetra] = useState<string | null>(null)
  const toques = useRef<number[]>([])
  const [tap, setTap] = useState<{ n: number; bpm: number | null }>({ n: 0, bpm: null })

  const mudar = async (d: AjusteFita & Partial<Pick<Extra, 'tom_alt' | 'bpm_alt'>>) => {
    if (!extraPronto) return avisar('Falta rodar a migração 0042_estudio_fita_extra.sql no Supabase.')
    const antes = x
    setX(v => ({ ...v, ...d }))
    if (!(await noBanco(f.id))) { setX(antes); return avisar('A fita ainda não chegou ao Nucleus. Ajuste quando ela subir.') }
    const { tom_alt: _a, bpm_alt: _b, ...ajuste } = d
    rodar(() => ajustarFita(f.id, ajuste))
  }

  /** Baixa (ou pega do aparelho) e decodifica o áudio. */
  const buffer = async () => {
    const b = await decodificar(await audioDaFita(f.id, noDrive))
    if (!b) throw new Error('Este aparelho não entende o formato dessa fita. Tente no computador.')
    return b
  }

  const detectar = async () => {
    if (!extraPronto) return avisar('Falta rodar a migração 0042_estudio_fita_extra.sql no Supabase.')
    setFazendo('detectar')
    try {
      const r = await analisar(await buffer())
      if (!(await noBanco(f.id))) return avisar('A fita ainda não chegou ao Nucleus.')
      setX(v => ({ ...v, analisada: true,
        ...(!v.tom_ok && { tom: r.analise.tom, tom_alt: r.analise.tom_alt }),
        ...(!v.bpm_ok && !v.sem_tempo && { bpm: r.analise.bpm, bpm_alt: r.analise.bpm_alt }) }))
      rodar(() => salvarAnalise(f.id, r), r.analise.tom || r.analise.bpm ? 'Tom e BPM achados. Confira.' : 'Não deu para achar tom nem BPM nessa fita.')
    } catch (e) { avisar((e as Error).message) } finally { setFazendo(null) }
  }

  const wav = async () => {
    setFazendo('wav')
    try { baixarWav(await buffer(), f.titulo, x.aparar_ini ?? 0, x.aparar_fim ?? Infinity) }
    catch (e) { avisar((e as Error).message) } finally { setFazendo(null) }
  }

  const transcrever = async () => {
    if (!noDrive) return avisar('A transcrição usa o arquivo do Drive. Espere a fita subir.')
    setFazendo('letra')
    try {
      const r = await fetch('/api/estudio/transcrever', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: f.id }) })
      const j = await r.json().catch(() => ({})) as { letra?: string; erro?: string }
      if (!r.ok) throw new Error(j.erro || 'O Gemini não respondeu. Tente de novo.')
      if (!j.letra) avisar('O Gemini não achou letra cantada nessa fita.')
      else setLetra(j.letra)
    } catch (e) { avisar((e as Error).message) } finally { setFazendo(null) }
  }

  const bater = () => {
    const agora = performance.now()
    const l = toques.current
    if (l.length && agora - l[l.length - 1] > 2000) l.length = 0 // parou: começa de novo
    l.push(agora)
    if (l.length > 16) l.shift()
    setTap({ n: l.length, bpm: tapTempo(l) })
  }

  return (
    <div className="fi-esperta">
      <Player id={f.id} noDrive={noDrive} picos={f.picos} duracao={f.duracao}
        edicao={{ ini: x.aparar_ini, fim: x.aparar_fim, marcadores: x.marcadores, mudar: d => mudar(d) }} />

      <div className="fi-caixas">
        <div className={`fi-caixa${x.tom && !x.tom_ok ? ' palpite' : ''}`}>
          <span className="est-rot">Tom</span>
          <b title={x.tom ? nomeTom(x.tom) : undefined}>{x.tom ? `${x.tom}${x.tom_ok ? '' : '?'}` : '—'}</b>
          <div className="fi-caixa-bts">
            {x.tom && !x.tom_ok && <button className="fi-chip" onClick={() => mudar({ tom_ok: true })}><Check size={12} /> confirmar</button>}
            {x.tom_alt && !x.tom_ok && <button className="fi-chip" onClick={() => mudar({ tom: x.tom_alt, tom_alt: x.tom, tom_ok: true })}>é {x.tom_alt}</button>}
            <select className="fi-sel" value={x.tom ?? ''} aria-label="Escolher o tom" onChange={e => mudar({ tom: e.target.value || null, tom_ok: Boolean(e.target.value) })}>
              <option value="">outro…</option>
              {TONS.map(t => <option key={t} value={t}>{t} · {nomeTom(t)}</option>)}
            </select>
          </div>
        </div>

        <div className={`fi-caixa${x.bpm && !x.bpm_ok && !x.sem_tempo ? ' palpite' : ''}`}>
          <span className="est-rot">BPM</span>
          <b>{x.sem_tempo ? 'livre' : x.bpm ? `${bpmTexto(x.bpm)}${x.bpm_ok ? '' : '?'}` : '—'}</b>
          <div className="fi-caixa-bts">
            {!x.sem_tempo && x.bpm && !x.bpm_ok && <button className="fi-chip" onClick={() => mudar({ bpm_ok: true })}><Check size={12} /> confirmar</button>}
            {!x.sem_tempo && x.bpm_alt && !x.bpm_ok && <button className="fi-chip" onClick={() => mudar({ bpm: x.bpm_alt, bpm_alt: x.bpm, bpm_ok: true })}>é {bpmTexto(x.bpm_alt)}</button>}
            {!x.sem_tempo && <button className="fi-chip fi-tap" onClick={bater}>toque no ritmo{tap.n ? ` (${tap.n})` : ''}</button>}
            {!x.sem_tempo && tap.bpm && <button className="fi-chip" onClick={() => { mudar({ bpm: Math.round(tap.bpm! * 10) / 10, bpm_ok: true }); toques.current = []; setTap({ n: 0, bpm: null }) }}>usar {bpmTexto(tap.bpm)}</button>}
            <button className="fi-chip" aria-pressed={x.sem_tempo} onClick={() => mudar({ sem_tempo: !x.sem_tempo })}>sem tempo fixo</button>
          </div>
        </div>
      </div>

      <div className="fi-ferramentas">
        {!x.analisada && <button className="botao secundario" disabled={!!fazendo} onClick={detectar}><Wand2 size={15} /> {fazendo === 'detectar' ? 'Ouvindo…' : 'Detectar tom e BPM'}</button>}
        <button className="botao secundario" disabled={!!fazendo} onClick={wav}><Download size={15} /> {fazendo === 'wav' ? 'Montando…' : x.aparar_ini || x.aparar_fim ? 'WAV aparado' : 'Baixar WAV'}</button>
        <button className="botao secundario" disabled={!!fazendo} onClick={transcrever}><Sparkles size={15} /> {fazendo === 'letra' ? 'Ouvindo…' : 'Transcrever letra'}</button>
      </div>

      {letra !== null && (
        <div className="fi-rascunho">
          <span className="est-rot">Letra cantada · rascunho do Gemini, confira</span>
          <textarea value={letra} onChange={e => setLetra(e.target.value)} rows={Math.min(12, letra.split('\n').length + 1)} maxLength={4000} aria-label="Letra transcrita" />
          <div className="est-bts">
            {f.musica_id && <button className="botao" onClick={() => rodar(() => levarAoRascunho(f.musica_id!, letra), 'Foi para o rascunho da música.', () => setLetra(null))}><FileText size={15} /> Levar ao rascunho</button>}
            <button className="botao secundario" onClick={() => navigator.clipboard.writeText(letra).then(() => avisar('Copiada.'), () => avisar('Não deu para copiar.'))}><Copy size={15} /> Copiar</button>
            <button className="botao secundario" onClick={() => setLetra(null)}>Descartar</button>
          </div>
        </div>
      )}
    </div>
  )
}
