'use client'
import { useState, useTransition } from 'react'
import { KeyRound } from 'lucide-react'
import { gerarChaveAtalho } from './acoes-atalho'

// A chave aparece só aqui, uma vez, na tela do usuário. O banco guarda só o hash.
export function ChaveAtalho({ temChave }: { temChave: boolean }) {
  const [chave, setChave] = useState<string | null>(null)
  const [ocupado, iniciar] = useTransition()
  return (
    <>
      <div className="acoes">
        <button className="botao secundario" disabled={ocupado}
          onClick={() => (!temChave || confirm('Gerar uma chave nova desliga a antiga. Continuar?')) && iniciar(async () => setChave(await gerarChaveAtalho()))}>
          <KeyRound size={18} />{temChave ? 'Gerar chave nova' : 'Gerar chave'}</button>
      </div>
      {chave && <>
        <p className="mensagem">Copie agora e cole no Atalho; ela não aparece de novo.</p>
        <input className="chave" readOnly value={chave} onFocus={e => e.currentTarget.select()} />
        <button className="botao" onClick={() => navigator.clipboard.writeText(chave)}>Copiar</button>
      </>}
    </>
  )
}
