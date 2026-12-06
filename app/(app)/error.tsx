'use client'
// Erro numa tela: mensagem clara e uma saída, em vez de página em branco.
export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <main>
      <h1 className="pagina titulo">Algo falhou.</h1>
      <p className="livre" role="alert">Não consegui carregar esta tela. Pode ser a internet ou o servidor. Seus dados não foram alterados.</p>
      <p style={{ marginTop: 16 }}><button className="btn-hoje" onClick={reset}>Tentar de novo</button></p>
    </main>
  )
}
