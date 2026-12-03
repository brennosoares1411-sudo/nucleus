import type { Metadata, Viewport } from 'next'
import { Archivo } from 'next/font/google'
import { supabaseServidor } from '@/lib/supabase/server'
import './globals.css'

const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], style: ['normal', 'italic'], variable: '--archivo' })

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
    <html lang="pt-BR" data-tema={data?.tema ?? 'sistema'} className={archivo.variable}>
      <body>{children}</body>
    </html>
  )
}
