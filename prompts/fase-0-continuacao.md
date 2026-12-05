# Fase 0: continuação (configuração e teste)

Continue a fase 0 do Nucleus de onde parou. Leia `prompts/fase-0.md` (escopo e "Pronto quando"), `DESIGN.md` e este arquivo. Não refaça protótipos nem código que já existe; ajuste só o que o teste mostrar quebrado.

## Onde paramos (04/12/2026)
- Identidade escolhida: mistura A + C, com o menu da A. Registrada em `DESIGN.md`; referência em `prototipos/d-mistura.html`.
- Código pronto e com build passando: Next.js 16.5 + Supabase (`@supabase/ssr`), sem Tailwind.
  - Login: `app/entrar`, `app/auth/callback`, `proxy.ts`.
  - Telas: `app/(app)/casco.tsx` (menu, barra do iPhone, busca Ctrl K, "+"), `app/(app)/page.tsx` (Início), `app/(app)/ajustes` (tema, backup, sair).
  - Backup e Drive: `lib/backup.ts`, `lib/drive.ts` (Drive por fetch, escopo `drive.file`), `app/api/backup`, `app/api/drive/*`.
  - Tarefa diária: `app/api/cron/diario` + `vercel.json` (09:00 UTC). Mantém o Supabase ativo e faz o backup no Drive quando o último tiver mais de 6,5 dias.
  - PWA: `app/manifest.ts`, `app/icon.tsx`, `app/apple-icon.tsx`.
  - Teste do fuso: `node lib/tempo.check.ts`.
- Supabase (projeto `gscmatoxjomczysvizid`, região São Paulo): `supabase/migrations/0001_base.sql` já rodado e conferido (RLS nas 3 tabelas, trava `barrar_desconhecidos`, 1 e-mail em `acesso_permitido`).
- GitHub: `brennosoares1411-sudo/nucleus` (privado), branch `main`, último push `ef524c0` (página pública `/privacidade`, exigida pelo Google para publicar; liberada no `proxy.ts`).
- Vercel: `https://nucleus-sv1r.vercel.app` publicado com as 4 variáveis do Supabase/cron. Faltam `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`.
- Documentação conferida: app OAuth em "Testing" expira o acesso em 7 dias, então publicar "Em produção" (`drive.file` é não sensível); cron da Vercel Hobby roda 1x/dia com folga de ±59 min; Supabase grátis tem 500 MB de banco, 1 GB de arquivos e pausa após 1 semana parado.

- **Feito em 04/12:** passo 1 (Google Cloud: projeto, Drive API, escopos, cliente OAuth, branding com página inicial + `/privacidade`, **Em produção / Externo** confirmado por print) e passo 2 (Supabase: provedor Google ligado e URL Configuration), segundo o usuário.
- **Próximo:** passo 3 (Vercel), depois o roteiro de teste. Comece guiando o passo 3.

## Passos que só o usuário faz (guiar um por vez, pedir confirmação de cada um)
Segredos nunca no chat nem no código; só na configuração da Vercel e do Supabase.

1. ✅ **Google Cloud** (conta brennosoares1411@gmail.com): projeto `Nucleus`; ativar a Google Drive API; Google Auth Platform com público Externo; escopos `userinfo.email`, `userinfo.profile`, `openid`, `drive.file`; cliente OAuth "Aplicativo da Web":
   - origem `https://nucleus-sv1r.vercel.app`
   - redirecionamentos `https://gscmatoxjomczysvizid.supabase.co/auth/v1/callback` e `https://nucleus-sv1r.vercel.app/api/drive/callback`
   - guardar ID e chave secreta (baixar o JSON)
   - Público → Publicar → **Em produção**
2. ✅ **Supabase**:
   - Authentication → Providers → Google: ativar, com o ID e a chave secreta.
   - URL Configuration: Site URL `https://nucleus-sv1r.vercel.app`; Redirect URL `https://nucleus-sv1r.vercel.app/auth/callback`.
3. **Vercel**: Settings → Environment Variables, adicionar `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` (valores do JSON baixado; Production), depois Deployments → último → Redeploy. Conferir antes que `/privacidade` abre sem login.

## Teste (o usuário testa e relata; não usar o Claude in Chrome para testar o app, só para SQL no Supabase)
Roteiro para entregar a ele:
1. PC: entrar com o Google, ver o Início com saudação, data e "Agora" no horário certo.
2. Menu: recolher e abrir (recarregar a página mantém o estado), Ctrl K, "em breve" nos módulos.
3. Ajustes → Tema: Claro, Escuro, Sistema; conferir que vale também no iPhone.
4. Ajustes → Baixar tudo: o arquivo JSON baixa com `preferencias`.
5. Ajustes → Conectar Google Drive: autorizar; a pasta "Nucleus backups" aparece no Drive com o primeiro arquivo.
6. iPhone, no Safari: entrar, Compartilhar → Adicionar à Tela de Início, abrir pelo ícone, conferir a barra inferior, "Tudo" e "+".
7. Isolamento: entrar com outra conta Google deve ser recusado ("Não deu para entrar"). Opcional: SQL de prova no Supabase, só com autorização.
8. Tarefa diária: em Vercel → Settings → Cron Jobs, rodar `/api/cron/diario` manualmente e ver a resposta `ok`.

Pedir autorização antes de rodar SQL no Supabase, publicar ou enviar commits ao GitHub.

## Fechamento
- Dizer o que foi testado e o que não foi, com franqueza.
- Marcar no `ROADMAP.md` as pendências da fase 0 (contas criadas, Drive autorizado) e anotar o que ficar pendente.
- Pendências conhecidas para registrar se não forem resolvidas:
  - O botão de busca no menu recolhido fica apertado sob o botão de recolher (vem do protótipo A).
  - Não há service worker ainda: o offline chega nas fases que precisam dele.
  - Backups antigos no Drive não são apagados; decidir retenção depois.
