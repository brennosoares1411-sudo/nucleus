'use client'
// Novo treino com IA: perguntas (voltam preenchidas) → Gemini monta → prévia → Mandar pro Hevy.
// Se o Gemini falhar: copiar o prompt, colar em outra IA e colar a resposta de volta aqui.
import { useState, useTransition } from 'react'
import { DIVISAO_ABC, PREF_VAZIA, type Plano, type PrefTreino } from '@/lib/treino-ia'
import { Campo } from '../mundo-comum'
import { useItens } from '../itens'
import { gerarPlano, lerRespostaColada, mandarProHevy, montarPedido } from './acoes'

const CAMPOS: [keyof PrefTreino, string, string][] = [
  ['gosta', 'Exercícios que você gosta', 'supino inclinado, remada curvada, agachamento livre'],
  ['nao_gosta', 'Exercícios que você não gosta (nunca entram)', 'leg press 45, burpee'],
  ['cardio', 'Cardio', '20 min de esteira inclinada no fim, 3x por semana'],
  ['prioridade', 'Músculo para priorizar ou poupar', 'priorizar ombros e costas'],
  ['lesoes', 'Lesões ou dores', 'joelho esquerdo incomoda em agachamento profundo'],
]

export function NovoTreino({ inicial }: { inicial: Partial<PrefTreino> }) {
  const { avisar } = useItens()
  const [pref, setPref] = useState<PrefTreino>({ ...PREF_VAZIA, ...inicial })
  const [prompt, setPrompt] = useState('')
  const [plano, setPlano] = useState<Plano | null>(null)
  const [falhou, setFalhou] = useState(false)
  const [colado, setColado] = useState('')
  const [enviado, setEnviado] = useState('')
  const [ocupado, iniciar] = useTransition()
  const set = (k: keyof PrefTreino, v: string) => setPref(p => ({ ...p, [k]: v }))

  const gerar = (variar: boolean) => iniciar(async () => {
    setEnviado('')
    const pedido = await montarPedido(pref)
    if (pedido.erro || !pedido.prompt) return avisar(pedido.erro ?? 'Não deu para montar o pedido.')
    setPrompt(pedido.prompt)
    const r = await gerarPlano(pedido.prompt, variar)
    if (r.erro || !r.plano) { setFalhou(true); return avisar(`A IA falhou: ${r.erro}. Use "Copiar prompt" abaixo.`) }
    setFalhou(false); setPlano(r.plano)
  })
  const copiar = () => iniciar(async () => {
    const p = prompt || (await montarPedido(pref)).prompt
    if (!p) return avisar('Não deu para montar o pedido.')
    setPrompt(p); await navigator.clipboard.writeText(p); setFalhou(true); avisar('Prompt copiado. Cole no ChatGPT, Claude ou Gemini e traga a resposta.')
  })
  const lerColado = () => iniciar(async () => { const r = await lerRespostaColada(colado); if (r.erro || !r.plano) return avisar(r.erro ?? 'Não entendi a resposta.'); setPlano(r.plano) })
  const enviar = () => plano && iniciar(async () => { const r = await mandarProHevy(plano); if (r.erro) return avisar(r.erro); setEnviado(`${r.n} rotinas na pasta "${r.pasta}" do Hevy.${r.letras ? ` Plano ligado: ${r.letras} (confira dias e horário em Rotinas).` : ''}`); avisar('Treino no Hevy!') })

  return (
    <div className="mu-duas">
      <form className="mu-bloco" onSubmit={e => { e.preventDefault(); gerar(false) }}>
        <div className="mu-rot">O que você quer<small>fica salvo para a próxima troca</small></div>
        <Campo nome="Objetivo"><select value={pref.objetivo} onChange={e => set('objetivo', e.target.value)}>{['Hipertrofia', 'Força', 'Emagrecer', 'Condicionamento', 'Manutenção'].map(o => <option key={o}>{o}</option>)}</select></Campo>
        <div className="mu-em-linha">
          <Campo nome="Dias por semana"><input type="number" min={1} max={7} value={pref.dias} onChange={e => set('dias', e.target.value)} /></Campo>
          <Campo nome="Minutos por treino"><input type="number" min={15} max={180} step={5} value={pref.minutos} onChange={e => set('minutos', e.target.value)} /></Campo>
        </div>
        <Campo nome="Divisão"><select value={pref.divisao === DIVISAO_ABC ? 'abc' : pref.divisao ? 'outra' : 'livre'} onChange={e => set('divisao', e.target.value === 'abc' ? DIVISAO_ABC : e.target.value === 'outra' ? ' ' : '')}>
          <option value="abc">ABC (gira nos dias)</option><option value="outra">Outra (escrever)</option><option value="livre">A IA escolhe (uma rotina por dia)</option></select></Campo>
        {pref.divisao === DIVISAO_ABC ? <p className="tr-divisao">{DIVISAO_ABC.split(' · ').map(l => <span key={l}><b>{l.slice(0, 1)}</b>{l.slice(3)}</span>)}</p>
          : pref.divisao && <Campo nome="Como dividir"><textarea rows={2} placeholder="Ex.: A: superiores · B: inferiores" value={pref.divisao.trim()} onChange={e => set('divisao', e.target.value || ' ')} /></Campo>}
        <Campo nome="Onde treina"><select value={pref.local} onChange={e => set('local', e.target.value)}>{['Academia completa', 'Academia do condomínio', 'Em casa (halteres)', 'Em casa (sem equipamento)'].map(o => <option key={o}>{o}</option>)}</select></Campo>
        {CAMPOS.map(([k, n, ex]) => <Campo key={k} nome={n}><textarea rows={2} placeholder={`Ex.: ${ex}`} value={pref[k]} onChange={e => set(k, e.target.value)} /></Campo>)}
        <div className="mu-acoes">
          <button className="botao" disabled={ocupado}>{ocupado ? 'Montando…' : 'Montar treino'}</button>
          <button type="button" className="botao secundario" disabled={ocupado} onClick={copiar}>Copiar prompt</button>
        </div>
      </form>

      <div className="mu-pilha">
        {falhou && <div className="mu-bloco"><div className="mu-rot">Resposta de outra IA</div>
          <p className="mu-suave">Cole o prompt copiado em outra IA e cole aqui o que ela responder (o JSON). Ele vira a prévia e vai para o Hevy do mesmo jeito.</p>
          <textarea className="mu-in" rows={6} value={colado} onChange={e => setColado(e.target.value)} placeholder='{"resumo": "...", "rotinas": [...]}' />
          <div className="mu-acoes"><button className="botao" disabled={ocupado || !colado.trim()} onClick={lerColado}>Ler resposta</button></div></div>}
        {!plano && !falhou && <p className="livre">Preencha ao lado e toque em "Montar treino". A IA usa seu histórico do Hevy (exercícios, recordes e séries por músculo das últimas 4 semanas) e só os exercícios dos aparelhos marcados em Rotinas. Com a divisão ABC, saem 3 rotinas ("Treino A", "B" e "C") que já entram no plano ao mandar pro Hevy.</p>}
        {plano && <>
          {plano.resumo && <div className="mu-bloco"><div className="mu-rot">A lógica</div><p>{plano.resumo}</p></div>}
          {plano.rotinas.map(r => <div key={r.titulo} className="mu-bloco"><div className="mu-rot">{r.titulo}<small>{r.exercicios.length} exercícios</small></div>
            {r.exercicios.map((e, k) => <div key={k} className="mu-linha"><span className="meio"><b>{e.nome}</b>{e.nota && <small>{e.nota}</small>}</span>
              <small>{e.minutos ? `${e.minutos} min` : `${e.series} × ${e.reps ?? '—'}${e.peso_kg ? ` · ${e.peso_kg} kg` : ''}`}</small></div>)}</div>)}
          <div className="mu-acoes">
            <button className="botao" disabled={ocupado || Boolean(enviado)} onClick={enviar}>{enviado ? 'Enviado' : 'Mandar pro Hevy'}</button>
            <button className="botao secundario" disabled={ocupado} onClick={() => gerar(true)}>Gerar de novo</button>
          </div>
          {enviado && <p className="mensagem">{enviado} Abra o Hevy &gt; Treino para ver.</p>}
        </>}
      </div>
    </div>
  )
}
