// M18 Sala de teclado · protótipo (descartável; nada vai para o app).
// Teoria (acorde → notas, versão fácil, inversão mais próxima, dedos, transposição, tom fácil pela voz) e os dados de mentira.
// No app isso é lib/teoria.ts (já existe no Estúdio) + lib/teclado.ts, com teste.
window.TK = window.TK || {}
;(() => {
  const SUST = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], BEM = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
  const PT = ['Dó', 'Dó♯', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Lá♭', 'Lá', 'Si♭', 'Si']
  const mod = n => ((n % 12) + 12) % 12
  const pcDe = s => { const i = SUST.indexOf(s); return i >= 0 ? i : BEM.indexOf(s) }
  const PRETA = new Set([1, 3, 6, 8, 10])
  const nomePT = midi => PT[mod(midi)] + (Math.floor(midi / 12) - 1)
  const notaPT = midi => PT[mod(midi)]

  /** Lê "C7M/E", "Am7", "G7sus4"… em raiz, intervalos e baixo. */
  function lerAcorde(a) {
    const m = /^([A-G])([#b]?)(.*?)(?:\/([A-G][#b]?))?$/.exec(a || ''); if (!m) return null
    const raiz = pcDe(m[1] + m[2]), suf = m[3], baixo = m[4] ? pcDe(m[4]) : null
    let iv = [0, 4, 7]
    const menor = /^m(?!aj)/.test(suf)
    if (menor) iv = [0, 3, 7]
    if (/dim|°/.test(suf)) iv = [0, 3, 6]
    if (/sus4/.test(suf)) iv = [0, 5, 7]; else if (/sus2/.test(suf)) iv = [0, 2, 7]
    if (/7M|maj7/.test(suf)) iv = [...iv, 11]; else if (/7/.test(suf)) iv = [...iv, 10]
    if (/6/.test(suf)) iv = [...iv, 9]
    if (/9/.test(suf)) iv = [...iv, 14]
    return { raiz, suf, baixo, iv, menor, letra: m[1] + m[2] }
  }
  /** Versão fácil: tríade maior, menor ou diminuta, sem extensões nem baixo trocado. */
  function facil(a) {
    const c = lerAcorde(a); if (!c) return a
    return c.letra + (c.menor ? 'm' : /dim|°/.test(c.suf) ? 'dim' : '')
  }
  const bemolTom = tom => ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm'].includes(tom)
  const nome = (pc, bem) => (bem ? BEM : SUST)[mod(pc)]
  function transpor(a, s, tomDestino) {
    const c = lerAcorde(a); if (!c || !s) return a
    const bem = bemolTom(tomDestino), m = /^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/.exec(a)
    return nome(c.raiz + s, bem) + m[2] + (c.baixo != null ? '/' + nome(c.baixo + s, bem) : '')
  }
  const transporTom = (tom, s) => { const menor = tom.endsWith('m'); const p = pcDe(menor ? tom.slice(0, -1) : tom); const r = nome(p + s, false) + (menor ? 'm' : ''); const b = nome(p + s, true) + (menor ? 'm' : ''); return bemolTom(b) ? b : r }
  const tomPT = tom => { const menor = tom.endsWith('m'); return PT[pcDe(menor ? tom.slice(0, -1) : tom)] + (menor ? ' menor' : ' maior') }

  /** Notas da mão (sem o baixo), na inversão mais próxima da anterior, dentro de [lo, hi]. */
  function voicing(a, anterior, lo = 55, hi = 79) {
    const c = lerAcorde(a); if (!c) return null
    const pcs = [...new Set(c.iv.map(i => mod(c.raiz + i)))].slice(0, 4)
    const cands = []
    for (let base = lo; base <= hi; base++) {
      if (!pcs.includes(mod(base))) continue
      const ns = [base]
      for (let k = 1; k < pcs.length; k++) { let n = ns[k - 1] + 1; while (!pcs.includes(mod(n)) || ns.some(x => mod(x) === mod(n))) n++; ns.push(n) }
      if (ns[ns.length - 1] <= hi + 2 && ns[ns.length - 1] - ns[0] <= 12) cands.push(ns)
    }
    if (!cands.length) return null
    const alvo = anterior?.length ? anterior.reduce((s, n) => s + n, 0) / anterior.length : (lo + hi) / 2 - 3
    cands.sort((x, y) => Math.abs(x.reduce((s, n) => s + n, 0) / x.length - alvo) - Math.abs(y.reduce((s, n) => s + n, 0) / y.length - alvo))
    const mao = cands[0]
    const baixoPc = c.baixo ?? c.raiz
    let baixo = 36 + mod(baixoPc - 0); if (baixo > 47) baixo -= 12
    return { mao, baixo, raiz: c.raiz }
  }
  /** Dedos de uma tríade (ou tétrade): direita 1-3-5 / 1-2-5, esquerda 5-3-1 / 5-2-1, pela inversão. */
  function dedos(mao, raiz, lado) {
    const inv = mao.findIndex(n => mod(n) === mod(raiz)) // 0 = fundamental, 1 = 2ª inversão (raiz no meio), 2 = 1ª inversão (raiz em cima)
    if (mao.length >= 4) return lado === 'd' ? [1, 2, 3, 5] : [5, 3, 2, 1]
    if (lado === 'd') return inv === 2 ? [1, 2, 5] : [1, 3, 5]
    return inv === 1 ? [5, 2, 1] : [5, 3, 1]
  }
  /** Tom em que a melodia cabe na voz (oitava livre); desempata por menos teclas pretas. */
  function tomFacil(melodia, voz, tomOriginal) {
    const lo = Math.min(...melodia), hi = Math.max(...melodia)
    let melhor = null
    for (let s = -6; s <= 6; s++) for (const oit of [-24, -12, 0, 12]) {
      const a = lo + s + oit, b = hi + s + oit
      const sobra = Math.min(a - voz.lo, voz.hi - b)
      if (sobra < 0) continue
      const pretas = melodia.filter(n => PRETA.has(mod(n + s))).length
      const nota = sobra * 2 - pretas * 1.5 - Math.abs(s) * 0.3
      if (!melhor || nota > melhor.nota) melhor = { s, oit, sobra, pretas, nota }
    }
    if (!melhor) return null
    return { ...melhor, tom: transporTom(tomOriginal, melhor.s) }
  }

  // ---------------- música de exemplo (domínio público) ----------------
  // "Brilha, brilha, estrelinha": melodia de "Ah! vous dirai-je, maman" (França, séc. XVIII), letra popular. Dó maior, 4/4.
  const L = (b, ...s) => s.map((t, i) => ({ b: b + i, t }))
  const silabas = [
    L(0, 'Bri', 'lha, ', 'bri', 'lha, ', 'es', 'tre', 'li-nha,'),
    L(8, 'Que', 'ro ', 'ver ', 'vo', 'cê ', 'bri', 'lhar.'),
    L(16, 'Faz ', 'de ', 'con', 'ta ', 'que é ', 'só ', 'mi-nha,'),
    L(24, 'Só ', 'pra ', 'ti ', 'i', 'rei ', 'can', 'tar.'),
    L(32, 'Bri', 'lha, ', 'bri', 'lha, ', 'es', 'tre', 'li-nha,'),
    L(40, 'Que', 'ro ', 'ver ', 'vo', 'cê ', 'bri', 'lhar.'),
  ]
  // [midi, dedo] por linha; a última nota de cada linha dura 2 tempos
  const LIN = [
    [[60, 1], [60, 1], [67, 4], [67, 4], [69, 5], [69, 5], [67, 4]],
    [[65, 4], [65, 4], [64, 3], [64, 3], [62, 2], [62, 2], [60, 1]],
    [[67, 5], [67, 5], [65, 4], [65, 4], [64, 3], [64, 3], [62, 2]],
    [[67, 5], [67, 5], [65, 4], [65, 4], [64, 3], [64, 3], [62, 2]],
    [[60, 1], [60, 1], [67, 4], [67, 4], [69, 5], [69, 5], [67, 4]],
    [[65, 4], [65, 4], [64, 3], [64, 3], [62, 2], [62, 2], [60, 1]],
  ]
  const melodia = LIN.flatMap((l, k) => l.map(([n, d], i) => ({ b: k * 8 + i, dur: i === 6 ? 2 : 1, n, dedo: d, troca: k === 1 && i === 0 })))
  const acordes = [
    [0, 'C7M'], [4, 'F6'], [6, 'C/E'], [8, 'F7M'], [10, 'C/E'], [12, 'G7sus4'], [14, 'C7M'],
    [16, 'C7M'], [18, 'F6'], [20, 'C/E'], [22, 'G7'], [24, 'Am7'], [26, 'F7M'], [28, 'C/E'], [30, 'G7'],
    [32, 'C7M'], [36, 'F6'], [38, 'C/E'], [40, 'F7M'], [42, 'C/E'], [44, 'G7sus4'], [46, 'C7M'],
  ].map(([b, a], i, arr) => ({ b, dur: (arr[i + 1]?.[0] ?? 48) - b, a }))
  const brilha = {
    id: 'brilha', titulo: 'Brilha, brilha, estrelinha', artista: 'Tradicional', tom: 'C', bpm: 96, porCompasso: 4, total: 48,
    estado: 1, spotify: 'Twinkle Twinkle Little Star · versão de piano', cor: '#ffd23f',
    trechos: [
      { id: 't1', nome: 'Parte A', ini: 0, fim: 16, nota: 4, melhor: 85 },
      { id: 't2', nome: 'Parte B', ini: 16, fim: 32, nota: 2, melhor: 60 },
      { id: 't3', nome: 'Parte A (volta)', ini: 32, fim: 48, nota: 4, melhor: 90 },
    ],
    acordes, melodia, silabas,
  }
  const ESTADOS = ['Aprendendo', 'Acordes ok', 'Com melodia', 'De cor']
  const COR_ESTADO = ['#ff8a3d', '#ffd23f', '#5b8cff', '#34d27f']
  const repertorio = [
    brilha,
    { id: 'cecilia', titulo: 'Cecília', artista: 'Anavitória', tom: 'G', bpm: 76, estado: 0, vazio: 'acordes', trechos: [{ nome: 'Verso', nota: 2 }, { nome: 'Refrão', nota: 1 }], cor: '#c9a7ff', ultima: 3 },
    { id: 'voltei', titulo: 'Voltei pra Mim', artista: 'Marina Sena', tom: 'Am', bpm: 104, estado: 0, vazio: 'cifra', trechos: [], cor: '#ff9ec8', ultima: null },
    { id: 'caju', titulo: 'Caju', artista: 'Liniker', tom: 'E', bpm: 88, estado: 0, vazio: 'cifra', trechos: [], cor: '#ffb36b', ultima: null },
    { id: 'neon', titulo: 'Neon na Garoa', artista: 'sua · do Estúdio', tom: 'Am', bpm: 92, estado: 1, estudio: true, trechos: [{ nome: 'Verso', nota: 3 }, { nome: 'Refrão', nota: 3 }], cor: '#ff4fb0', ultima: 6 },
  ]
  // prática dos últimos 35 dias (minutos), hoje começa em 0 e conta de verdade
  const hist = [0, 12, 18, 0, 26, 14, 11, 0, 0, 15, 22, 30, 12, 10, 0, 13, 27, 11, 16, 0, 12, 10, 25, 14, 18, 12, 31, 11, 10, 15, 22, 12, 26, 14]
  const voz = { lo: 50, hi: 64, texto: 'Ré3 a Mi4' }
  const gravacoes = [
    { mes: 'Out', ano: 2026, tempo: 0.62, erros: 0.18, duracao: '0:52', nota: 'primeira: travei na parte B' },
    { mes: 'Nov', ano: 2026, tempo: 0.78, erros: 0.08, duracao: '0:41', nota: 'parte B melhor' },
    { mes: 'Dez', ano: 2026, tempo: null, erros: 0, duracao: null, nota: 'falta gravar' },
  ]
  const exercicios = [
    { id: 'leitura', nome: 'Leitura de notas', desc: 'A nota aparece na pauta; você acha no teclado.', teoria: 'Na clave de sol, as linhas de baixo para cima são Mi, Sol, Si, Ré, Fá. O Dó central fica numa linha extra embaixo.' },
    { id: 'campo', nome: 'Acordes do campo', desc: 'I – IV – V – vi no tom: C, F, G, Am.', teoria: 'O campo harmônico são os acordes feitos só com as notas da escala. I, IV e V são maiores; ii, iii e vi, menores.' },
    { id: 'inversoes', nome: 'Inversões', desc: 'O mesmo acorde nas três posições.', teoria: 'Inverter é trocar qual nota fica embaixo. Dó-Mi-Sol, Mi-Sol-Dó e Sol-Dó-Mi são todos Dó maior.' },
    { id: 'escalas', nome: 'Escalas com dedilhado', desc: 'Dó maior, mão direita: 1 2 3 · 1 2 3 4 5.', teoria: 'Na escala de Dó, o polegar passa por baixo depois do Mi (dedo 3) para alcançar o Fá.' },
  ]
  Object.assign(TK, { SUST, PT, PRETA, mod, pcDe, nomePT, notaPT, lerAcorde, facil, transpor, transporTom, tomPT, voicing, dedos, tomFacil, brilha, repertorio, ESTADOS, COR_ESTADO, hist, voz, gravacoes, exercicios })
})()
