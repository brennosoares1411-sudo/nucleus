// Marca do app: fundo preto com as seis faixas inclinadas, uma por área.
const CORES = ['#5b8cff', '#ffb51f', '#34d27f', '#ff6d4d', '#d38bff', '#2dd2bf']

export function Marca({ tamanho }: { tamanho: number }) {
  const u = tamanho / 100
  return (
    <div style={{ width: '100%', height: '100%', background: '#000', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 5 * u, padding: `0 ${22 * u}px` }}>
      {CORES.map((c, i) => (
        <div key={c} style={{ height: 6.5 * u, width: `${100 - i * 9}%`, background: c, borderRadius: 2 * u, transform: 'skewX(-20deg)' }} />
      ))}
    </div>
  )
}
