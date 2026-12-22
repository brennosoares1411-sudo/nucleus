'use client'
// Estúdio · aba Áudios: gravações e versões de um lado, o projeto do FL ou Ableton do outro.
import { useState } from 'react'
import { Ellipsis, ExternalLink, Mic, Pause, Play, Plus, Trash2 } from 'lucide-react'
import { useRodar } from '../../../mundo-comum'
import { Onda } from '../../../base-musica'
import { caminhoDaw } from '@/lib/estudio'
import { apagarAnexo, novoAnexo } from '../../acoes'
import { detalhe, type PropsPainel } from './paineis'

export function AbaAudios({ d, audios, p, ir, enviar, gravar }: PropsPainel) {
  const { rodar, ocupado, avisar } = useRodar(), [n, setN] = useState({ nome: '', url: '' }), [novo, setNovo] = useState(false)
  const copiar = (t: string) => navigator.clipboard.writeText(t).then(() => avisar('Caminho copiado. Cole no FL Studio ou no Explorador.'), () => avisar('Não deu para copiar aqui.'))
  return <div className="el-cont nm-rola"><div className="el-duo">
    <section><h2>Gravações e versões</h2>
      {!audios.length && <p className="nm-sv" style={{ marginBottom: 14 }}>Nenhum áudio ainda. Grave a melodia, ou mande o beat, a voz guia ou o mix. Tudo fica no seu Drive.</p>}
      {audios.map(a => { const meu = p.atual?.id === a.id, on = p.tocando && meu; return <div key={a.id} className="el-audio">
        <button className="nm-play peq" onClick={() => p.escolher(a.id, true)} aria-label={`${on ? 'Pausar' : 'Tocar'} ${a.titulo}`}>{on ? <Pause size={18} /> : <Play size={18} />}</button>
        <span className="x"><b>{a.titulo}</b><small className="nm-num">{detalhe(a)}</small></span>
        <Onda picos={a.picos} pos={meu && p.dur ? p.t / p.dur : 0} pular={meu && p.dur ? f => p.ir(f * p.dur) : undefined} />
        <button className="nm-ic" onClick={() => { p.escolher(a.id, false); ir('audio') }} aria-label={`Mais de ${a.titulo}`}><Ellipsis size={20} /></button></div> })}
      <div className="nm-ops"><button className="nm-bt el-rec" onClick={() => gravar(null)}><Mic size={17} />Gravar</button><button className="nm-bt" onClick={enviar}><Plus size={17} />Enviar arquivo</button>
        {audios.length > 1 && <button className="nm-bt" onClick={() => { p.escolher(audios[0].id, false); p.comparar(audios[1].id); avisar('Embaixo, toque num ou no outro: o som troca no mesmo ponto.') }}>Comparar as duas últimas</button>}
        {p.atual && <button className="nm-bt" onClick={() => gravar(p.atual)}>Voz por cima de {p.atual.titulo}</button>}</div>
    </section>
    <section><h2>Projeto do FL ou Ableton</h2>
      {d.anexos.map(a => { const c = caminhoDaw(a.url); return <div key={a.id} className="el-audio"><span className="x l"><b>{a.nome}</b><small>{a.url}</small></span>
        {c ? <button className="nm-bt" onClick={() => void copiar(c)}>Copiar caminho</button> : <a className="nm-ic" href={a.url} target="_blank" rel="noreferrer" aria-label={`Abrir ${a.nome}`}><ExternalLink size={18} /></a>}
        <button className="nm-ic" disabled={ocupado} aria-label={`Tirar ${a.nome}`} onClick={() => confirm('Tirar daqui? O arquivo no computador não muda.') && rodar(() => apagarAnexo(a.id))}><Trash2 size={18} /></button></div> })}
      {novo ? <form className="el-form" onSubmit={e => { e.preventDefault(); rodar(() => novoAnexo(d.musica.id, n.nome, n.url), 'Guardado.', () => { setN({ nome: '', url: '' }); setNovo(false) }) }}>
        <input value={n.url} onChange={e => setN({ ...n, url: e.target.value })} placeholder="C:\\Projetos\\noite.flp ou um link" aria-label="Caminho ou link" autoFocus required /><input value={n.nome} onChange={e => setN({ ...n, nome: e.target.value })} placeholder="Nome, se quiser" maxLength={120} aria-label="Nome" />
        <p className="nm-sv nm-pq">No Windows, clique no arquivo com Shift e o botão direito e escolha “Copiar como caminho”.</p>
        <div className="nm-ops"><button className="nm-bt cheio" disabled={ocupado || !n.url.trim()}>Guardar</button><button type="button" className="nm-bt" onClick={() => setNovo(false)}>Cancelar</button></div></form>
        : <button className="nm-bt" onClick={() => setNovo(true)}><Plus size={17} />Guardar .flp ou .als</button>}
    </section>
  </div></div>
}
