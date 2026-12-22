// Teclado · lê uma parte do vídeo; se não der, tenta uma vez de outro jeito (cada tentativa cabe no minuto do servidor).
import { lerParte } from './acoes-aula'

export async function lerParteDuasVezes(id: string, nome: string) {
  const r = await lerParte(id, nome)
  return !r.erro || /limite|0056|Sessão|não vem de um vídeo/.test(r.erro) ? r : lerParte(id, nome, true)
}
