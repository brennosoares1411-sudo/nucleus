// Escrever a letra sem ver os [acordes]: tira os acordes do texto e os devolve ao lugar depois de cada edição.
const ACORDE = /\[[^\]\n]*\]/g

/** A letra como se lê, sem os acordes. */
export const semAcordes = (letra: string) => letra.replace(ACORDE, '')

/** Aplica no texto com acordes a edição feita no texto sem acordes. Acorde some só quando a sílaba dele foi apagada. */
export function comAcordes(antiga: string, puroNovo: string): string {
  const marcas: { pos: number; acorde: string }[] = []
  let puro = '', ult = 0
  for (const m of antiga.matchAll(ACORDE)) { puro += antiga.slice(ult, m.index); marcas.push({ pos: puro.length, acorde: m[0] }); ult = m.index + m[0].length }
  puro += antiga.slice(ult)
  if (!marcas.length || puro === puroNovo) return marcas.length ? antiga : puroNovo
  // uma edição na caixa de texto é sempre um pedaço contínuo trocado por outro
  const max = Math.min(puro.length, puroNovo.length)
  let ini = 0, fim = 0
  while (ini < max && puro[ini] === puroNovo[ini]) ini++
  while (fim < max - ini && puro[puro.length - 1 - fim] === puroNovo[puroNovo.length - 1 - fim]) fim++
  const delta = puroNovo.length - puro.length
  let out = '', de = 0
  for (const m of marcas) {
    // digitar logo antes da sílaba empurra o acorde junto com ela; apagar a sílaba leva o acorde
    const pos = m.pos >= puro.length - fim ? m.pos + delta : m.pos <= ini && !(m.pos === ini && ini < puro.length - fim) ? m.pos : null
    if (pos == null) continue
    out += puroNovo.slice(de, pos) + m.acorde; de = pos
  }
  return out + puroNovo.slice(de)
}

/** Põe (ou tira, com '') o acorde numa posição do texto sem acordes de uma linha. */
export function porAcorde(linha: string, pos: number, acorde: string): string {
  let out = '', n = 0, posto = false
  const por = () => { if (!posto && n === pos) { if (acorde) out += `[${acorde}]`; posto = true } }
  for (const m of linha.matchAll(/\[([^\]]*)\]|([^[]|\[)/g)) {
    if (m[1] != null) { if (n === pos) por(); else out += m[0]; continue }
    por(); out += m[2]; n++
  }
  por()
  return out
}
