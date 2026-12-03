import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { Download, HardDriveUpload, LogOut, RefreshCw } from 'lucide-react'
import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { backupNoDrive } from '@/lib/backup'
import { dataCurtaSP } from '@/lib/tempo'

const TEMAS = [['sistema', 'Sistema'], ['claro', 'Claro'], ['escuro', 'Escuro']] as const

async function salvarTema(form: FormData) {
  'use server'
  const tema = String(form.get('tema'))
  if (!TEMAS.some(([v]) => v === tema)) return
  const supabase = await supabaseServidor()
  await supabase.from('preferencias').upsert({ tema, atualizado_em: new Date().toISOString() })
  revalidatePath('/', 'layout')
}

async function backupAgora() {
  'use server'
  const { data } = await (await supabaseServidor()).auth.getClaims()
  let r = 'ok'
  try { await backupNoDrive(data!.claims.sub) } catch { r = 'erro' }
  redirect(`/ajustes?drive=${r}`)
}

async function sair() {
  'use server'
  await (await supabaseServidor()).auth.signOut()
  redirect('/entrar')
}

const cor = (id: string) => ({ '--cor': `var(--${id})` }) as React.CSSProperties

export default async function Ajustes({ searchParams }: { searchParams: Promise<{ drive?: string }> }) {
  const { drive } = await searchParams
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  const [{ data: pref }, { data: integ }] = await Promise.all([
    supabase.from('preferencias').select('tema').maybeSingle(),
    supabaseAdmin().from('integracoes').select('google_refresh_token, ultimo_backup, ultimo_erro').eq('user_id', data!.claims.sub).maybeSingle(),
  ])
  const tema = pref?.tema ?? 'sistema'
  const conectado = Boolean(integ?.google_refresh_token)

  return (
    <main>
      <p className="data">{data!.claims.email}</p>
      <h1 className="pagina titulo">Ajustes</h1>
      <div className="ajustes">
        <section className="cartao" style={cor('cultura')}>
          <h2 className="titulo">Tema</h2>
          <p>&quot;Sistema&quot; segue o claro ou escuro do aparelho.</p>
          <form action={salvarTema} className="segmentos">
            {TEMAS.map(([v, rotulo]) => <button key={v} name="tema" value={v} aria-pressed={tema === v}>{rotulo}</button>)}
          </form>
        </section>

        <section className="cartao" style={cor('hoje')}>
          <h2 className="titulo">Backup</h2>
          <p>
            {conectado
              ? `Cópia semanal automática na pasta "Nucleus backups" do Google Drive. Última: ${integ?.ultimo_backup ? dataCurtaSP(integ.ultimo_backup) : 'ainda nenhuma'}.`
              : 'Baixe tudo quando quiser. Conecte o Google Drive para receber uma cópia toda semana.'}
          </p>
          <div className="acoes">
            <a className="botao" href="/api/backup" download><Download size={18} />Baixar tudo</a>
            {conectado
              ? <form action={backupAgora}><button className="botao secundario"><RefreshCw size={18} />Copiar no Drive agora</button></form>
              : <a className="botao secundario" href="/api/drive/conectar"><HardDriveUpload size={18} />Conectar Google Drive</a>}
          </div>
          {drive === 'ok' && <p className="mensagem">Cópia enviada ao Drive.</p>}
          {(drive === 'erro' || integ?.ultimo_erro) && (
            <p className="mensagem erro">O último envio ao Drive falhou{integ?.ultimo_erro ? `: ${integ.ultimo_erro}` : ''}. Tente de novo; se repetir, reconecte o Drive.</p>
          )}
          {conectado && <p style={{ marginTop: 10 }}><a href="/api/drive/conectar" style={{ textDecoration: 'underline' }}>Reconectar o Drive</a></p>}
        </section>

        <section className="cartao" style={cor('eu')}>
          <h2 className="titulo">Conta</h2>
          <p>Só esta conta Google entra no Nucleus.</p>
          <form action={sair} className="acoes"><button className="botao secundario"><LogOut size={18} />Sair</button></form>
        </section>
      </div>
    </main>
  )
}
