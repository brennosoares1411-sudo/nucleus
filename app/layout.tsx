import type { Metadata, Viewport } from 'next'
import { Archivo, Hanken_Grotesk, Roboto } from 'next/font/google'
import { supabaseServidor } from '@/lib/supabase/server'
import './globals.css'

const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], style: ['normal', 'italic'], variable: '--archivo' })
// Só a Agenda usa (o visual do Google Agenda); o arquivo só baixa onde a fonte aparece.
const roboto = Roboto({ subsets: ['latin'], weight: ['400', '500', '700'], variable: '--roboto', preload: false })
const hanken = Hanken_Grotesk({ subsets: ['latin'], weight: ['400', '500', '700', '800'], variable: '--hanken', preload: false })

export const metadata: Metadata = {
  title: 'Nucleus',
  appleWebApp: { capable: true, title: 'Nucleus', statusBarStyle: 'black-translucent' },
}
export const viewport: Viewport = {
  viewportFit: 'cover',
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f4f4f5' }, { media: '(prefers-color-scheme: dark)', color: '#000000' }],
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const supabase = await supabaseServidor()
  const { data } = await supabase.from('preferencias').select('tema').maybeSingle()
  return (
    <html lang="pt-BR" data-tema={data?.tema ?? 'sistema'} className={`${archivo.variable} ${roboto.variable} ${hanken.variable}`}>
      <body>{children}</body>
    </html>
  )
}
