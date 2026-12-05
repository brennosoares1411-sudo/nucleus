export const metadata = { title: 'Privacidade · Nucleus' }

export default function Privacidade() {
  return (
    <main className="entrar" style={{ textAlign: 'left', maxWidth: 640, margin: '0 auto' }}>
      <h1 className="titulo">Privacidade.</h1>
      <p>O Nucleus é um app pessoal, de uso exclusivo do seu dono. Nenhuma outra conta consegue entrar.</p>
      <p>Do Google, o app usa só o seu nome, e-mail e foto, para o login, e o acesso aos arquivos que ele mesmo cria no Google Drive (a pasta &quot;Nucleus backups&quot;), para guardar cópias de segurança.</p>
      <p>Os dados ficam no banco do app (Supabase) e nesses backups. Não são vendidos, compartilhados nem usados para publicidade.</p>
      <p>Para revogar o acesso, use myaccount.google.com/permissions.</p>
    </main>
  )
}
