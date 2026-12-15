'use client'
// Widget do iPhone pelo app Scriptable: o código abaixo desenha o resumo do dia na tela de início.
import { useState } from 'react'
import { Copy } from 'lucide-react'

export function WidgetIphone() {
  const [copiado, setCopiado] = useState(false)
  const codigo = () => `// Nucleus: widget grande (o desenho vem do servidor; este código não muda)
const KEY = "COLE_A_CHAVE_AQUI"
const ORIGEM = "${location.origin}"
const AsyncFn = Object.getPrototypeOf(async function () {}).constructor
const cod = await new Request(ORIGEM + "/api/atalho/widget/script").loadString()
await new AsyncFn("KEY", "ORIGEM", "config", "Script", "ListWidget", "Color", "Font", "Size", "Rect", "Point", "Path", "DrawContext", "Request", cod)(KEY, ORIGEM, config, Script, ListWidget, Color, Font, Size, Rect, Point, Path, DrawContext, Request)`
  return (
    <details>
      <summary>Widget na tela de início (Scriptable)</summary>
      <p className="mensagem">No Scriptable, apague o script antigo, crie um novo e cole o código abaixo. Troque COLE_A_CHAVE_AQUI pela chave, toque em ▶ para ver o widget e depois use o tamanho GRANDE na tela de início. O desenho é atualizado pelo servidor: quando eu mudar o visual, você não precisa colar nada de novo.</p>
      <button className="botao secundario" onClick={() => navigator.clipboard.writeText(codigo()).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2000) })}><Copy size={16} />{copiado ? 'Copiado' : 'Copiar o código'}</button>
    </details>
  )
}
