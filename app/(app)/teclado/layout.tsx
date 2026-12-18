import { Envios } from '../estudio/envios'
import '../estudio/estudio.css'

// Sala de teclado: a gravação do mês usa a fila de fitas do Estúdio; aqui ela continua subindo para o Drive.
export default function LayoutTeclado({ children }: { children: React.ReactNode }) {
  return <>{children}<Envios /></>
}
