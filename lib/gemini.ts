// Gemini (camada grátis). Só no servidor: a chave fica em GEMINI_API_KEY, nunca vai ao navegador.
// Recebe só o que pode sair: descrição de estabelecimento (sem valor, saldo ou nome de pessoa: quem chama filtra com podeIrAoGemini)
// conteúdo de receita (link, foto, texto) e o pedido de treino (preferências + histórico do Hevy). Também nomes de itens de nota fiscal (sem preço) e fotos de nota ou de prateleira. Para o Currículo: a vaga e o conteúdo profissional, sem nome nem contato (semContato), e só os dados dos certificados. Nunca diário, anotações, arquivos de documentos ou pessoas.
// ponytail: o modelo vem do alias "latest" do Google; troque em GEMINI_MODELO se ele mudar de nome ou de limite.

export type Parte = { text: string } | { inline_data: { mime_type: string; data: string } } | { file_data: { file_uri: string; mime_type?: string }; video_metadata?: { start_offset?: string; end_offset?: string; fps?: number } }

/** Pergunta ao Gemini e devolve a resposta já como JSON. */
export async function geminiJSON<T>(partes: Parte[], timeoutMs = 15000, temperature = 0, modeloFixo?: string): Promise<T> {
  const chave = process.env.GEMINI_API_KEY
  if (!chave) throw new Error('Gemini sem chave (GEMINI_API_KEY).')
  const modelo = modeloFixo ?? process.env.GEMINI_MODELO ?? 'gemini-flash-lite-latest'
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(timeoutMs),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave },
    body: JSON.stringify({ contents: [{ parts: partes }], generationConfig: { responseMimeType: 'application/json', temperature } }),
  })
  if (r.status === 429) throw new Error('O Gemini grátis atingiu o limite agora. Tente daqui a pouco.')
  if (!r.ok) {
    const motivo = String((await r.json().catch(() => null))?.error?.message ?? '').slice(0, 300)
    console.error('Gemini', r.status, modelo, motivo)
    throw new Error(`Gemini ${r.status}`, { cause: motivo })
  }
  const texto = (await r.json())?.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}'
  return JSON.parse(texto) as T
}

/** Palpite de categoria para descrições de compra. */
export async function sugerirCategorias(descricoes: string[], categorias: string[]): Promise<Record<string, string>> {
  if (!process.env.GEMINI_API_KEY || !descricoes.length) return {}
  const pedido = `Classifique cada descrição de compra no Brasil em UMA destas categorias: ${categorias.join(', ')}.
Responda só um objeto JSON {"descrição exata": "categoria"}. Se não souber, use "Outros".
Descrições:\n${descricoes.slice(0, 100).map(d => `- ${d}`).join('\n')}`
  const saida = await geminiJSON<Record<string, string>>([{ text: pedido }])
  return Object.fromEntries(Object.entries(saida).filter(([, c]) => categorias.includes(c) && c !== 'Outros'))
}

/** Pergunta com a busca do Google ligada (grounding). Devolve o texto e os endereços das fontes. */
export async function geminiBusca(pedido: string, timeoutMs = 25000): Promise<{ texto: string; fontes: string[] }> {
  const chave = process.env.GEMINI_API_KEY
  if (!chave) throw new Error('Gemini sem chave (GEMINI_API_KEY).')
  const modelo = process.env.GEMINI_MODELO ?? 'gemini-flash-lite-latest'
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(timeoutMs),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave },
    body: JSON.stringify({ contents: [{ parts: [{ text: pedido }] }], tools: [{ google_search: {} }], generationConfig: { temperature: 0 } }),
  })
  if (r.status === 429) throw new Error('O Gemini grátis atingiu o limite agora. Tente daqui a pouco.')
  if (!r.ok) throw new Error(`Gemini ${r.status}`)
  const c = (await r.json())?.candidates?.[0]
  const texto = (c?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('\n')
  const fontes = (c?.groundingMetadata?.groundingChunks ?? []).map((g: { web?: { uri?: string; title?: string } }) => `${g.web?.uri ?? ''} ${g.web?.title ?? ''}`)
  return { texto, fontes }
}
