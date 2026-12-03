# Fase 0: base e design

Vamos construir a fase 0 do Nucleus. Antes de qualquer coisa, leia `PLANO.md`, `ROADMAP.md` e `modulos/inicio.md`. As decisões ali estão fechadas: não refaça o grilling. Pergunte só o que faltar e mudar o que você vai fazer, em perguntas numeradas com recomendação.

## Escopo
1. Identidade visual: tipografia, cores (base neutra + uma cor por área: Hoje, Casa, Dinheiro, Eu, Cultura, Mundo), claro e escuro, movimento, componentes básicos.
2. Navegação: sidebar moderna e minimizável no PC; barra inferior no iPhone (Início, Agenda, +, Finanças, Tudo); busca global.
3. Login com Google.
4. Banco (Supabase) com acesso restrito ao meu usuário.
5. PWA instalável no iPhone.
6. Início simples (o dia em destaque), que cresce a cada fase.
7. Backup: exportar tudo por botão e cópia semanal no Google Drive, mais a tarefa diária no servidor.

Fora desta fase: qualquer módulo. Na navegação eles aparecem como "em breve".

## Ordem de trabalho
**Etapa A: protótipos. Pare aqui e espere minha escolha.**
- 3 direções visuais realmente diferentes entre si (não só troca de cor), cada uma com sidebar aberta e minimizada, Início, claro e escuro.
- Base Apple (respiro, movimento suave), títulos com atitude Adidas, criativo.
- HTML estático em `prototipos/`, aberto no PC, com botão que alterna para a visualização iPhone. Dados de exemplo fictícios.
- Confira cada protótipo no Chrome com captura de tela antes de me mostrar.

**Etapa B: implementação**, só depois que eu escolher.
- Next.js + Supabase + Vercel, planos grátis, custo zero.
- Registre a identidade escolhida em `DESIGN.md`.
- Me guie passo a passo no que só eu posso fazer (contas Supabase, Vercel, Google Cloud; autorizar o Drive). Segredos vão na configuração do ambiente, nunca no chat nem no código.
- Confira na documentação atual o limite dos planos grátis, o agendamento da tarefa diária e a expiração do acesso Google em modo de teste.
- Me peça autorização antes de rodar SQL no Supabase, publicar ou enviar para um repositório remoto.

## Pronto quando
- Entro com o Google no PC e no iPhone, com o app instalado.
- Outro usuário não consegue ler meus dados.
- Navegação, tema claro/escuro e Início funcionam.
- Backup manual baixa os dados e o semanal aparece no Drive.

No fim, diga o que foi testado e o que não foi, e marque as pendências no `ROADMAP.md`.
