// Coordenadas das cidades mais comuns, para o mapa de Pessoas (sem chamar serviço de geocodificação: a cidade é um texto livre).
const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

const CIDADES: Record<string, [number, number]> = {
  'sao paulo': [-23.55, -46.63], 'rio de janeiro': [-22.91, -43.17], 'belo horizonte': [-19.92, -43.94], 'brasilia': [-15.79, -47.88], 'salvador': [-12.97, -38.5],
  'fortaleza': [-3.73, -38.53], 'recife': [-8.05, -34.88], 'porto alegre': [-30.03, -51.23], 'curitiba': [-25.43, -49.27], 'manaus': [-3.12, -60.02],
  'belem': [-1.46, -48.5], 'goiania': [-16.68, -49.25], 'campinas': [-22.91, -47.06], 'sao luis': [-2.53, -44.3], 'maceio': [-9.67, -35.74],
  'natal': [-5.79, -35.21], 'teresina': [-5.09, -42.8], 'joao pessoa': [-7.12, -34.86], 'florianopolis': [-27.6, -48.55], 'vitoria': [-20.32, -40.34],
  'cuiaba': [-15.6, -56.1], 'campo grande': [-20.47, -54.62], 'aracaju': [-10.91, -37.07], 'santos': [-23.96, -46.33], 'niteroi': [-22.88, -43.1],
  'guarulhos': [-23.46, -46.53], 'osasco': [-23.53, -46.79], 'santo andre': [-23.66, -46.53], 'sao bernardo do campo': [-23.69, -46.56], 'sorocaba': [-23.5, -47.46],
  'ribeirao preto': [-21.18, -47.81], 'uberlandia': [-18.92, -48.28], 'juiz de fora': [-21.76, -43.35], 'londrina': [-23.31, -51.16], 'maringa': [-23.42, -51.94],
  'joinville': [-26.3, -48.85], 'blumenau': [-26.92, -49.07], 'caxias do sul': [-29.17, -51.18], 'pelotas': [-31.77, -52.34], 'petropolis': [-22.5, -43.18],
  'sao jose dos campos': [-23.22, -45.9], 'jundiai': [-23.19, -46.88], 'piracicaba': [-22.73, -47.65], 'bauru': [-22.31, -49.06], 'macapa': [0.03, -51.07],
  'porto velho': [-8.76, -63.9], 'rio branco': [-9.97, -67.81], 'boa vista': [2.82, -60.67], 'palmas': [-10.18, -48.33], 'lisboa': [38.72, -9.14],
  'porto': [41.15, -8.61], 'nova york': [40.71, -74.0], 'new york': [40.71, -74.0], 'londres': [51.51, -0.13], 'london': [51.51, -0.13], 'paris': [48.86, 2.35],
  'madri': [40.42, -3.7], 'madrid': [40.42, -3.7], 'buenos aires': [-34.6, -58.38], 'miami': [25.76, -80.19], 'toquio': [35.68, 139.69], 'berlim': [52.52, 13.4],
}

/** "São Paulo, SP" → [lat, lng]. Tira o estado depois da vírgula ou do traço. Não achou: null. */
export function coordenadaDaCidade(texto: string | null): [number, number] | null {
  if (!texto) return null
  const nome = semAcento(texto.split(/[,/–-]/)[0])
  return CIDADES[nome] ?? null
}
