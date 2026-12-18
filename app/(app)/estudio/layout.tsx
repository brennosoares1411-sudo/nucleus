import { Envios } from './envios'

// Estúdio: em qualquer tela da área, as fitas guardadas no aparelho continuam subindo para o Drive.
export default function LayoutEstudio({ children }: { children: React.ReactNode }) {
  return <>{children}<Envios /></>
}
