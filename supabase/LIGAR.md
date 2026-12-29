# Como ligar o banco de dados

Faça na ordem. Enquanto `site/config.js` estiver vazio, o site funciona como antes.

## 1. Criar o projeto
Em [supabase.com](https://supabase.com), **New project**, região **South America (São Paulo)**. Guarde a senha do banco em local seguro.

## 2. Criar as tabelas
**SQL Editor > New query**, cole o conteúdo inteiro de `supabase/banco.sql` e clique em **Run**. Rode uma vez só.

## 3. Configurar o login
**Authentication**:
- **Sign In / Providers > Email**: deixe **Confirm email ligado** (obrigatório: é o que impede alguém de ver ordens de outra pessoa) e senha mínima de **8** caracteres.
- **URL Configuration**: em **Site URL**, o endereço do site (ex.: `https://SEU-SITE.pages.dev`). Em **Redirect URLs**, adicione `https://SEU-SITE.pages.dev/**`.
- **SMTP Settings** (em Emails): ligue o **Custom SMTP**. Sem isso o Supabase só envia para a sua própria equipe.
  Com o Gmail da loja: servidor `smtp.gmail.com`, porta `465`, usuário = o e-mail, senha = uma [senha de app](https://myaccount.google.com/apppasswords) (exige verificação em duas etapas). Digite a senha só no painel.

## 4. Publicar a função de funcionários
**Edge Functions > Deploy a new function > Via Editor**:
- nome exatamente `funcionarios`;
- cole o conteúdo de `supabase/functions/funcionarios/index.ts`;
- depois, nas configurações da função, desligue **Verify JWT** (a função confere o login e o cargo por conta própria);
- em **Edge Functions > Secrets**, crie `SITE_URL` com o endereço do site.

Você não precisa copiar chave secreta nenhuma: o Supabase a entrega à função automaticamente.

## 5. Apontar o site para o banco
Em **Project Settings > API Keys** (a URL fica em **Data API**), copie a URL e a chave **publishable** para `site/config.js`.
**Nunca** coloque a chave `secret` ou `service_role` no site nem no Git.

## 6. Tornar a sua conta a primeira administradora
1. No site, clique em **Entrar > Criar conta** e confirme o e-mail.
2. No painel do Supabase, **SQL Editor**, rode (troque o e-mail):

```sql
update public.perfis set cargo = 'administrador'
where email = 'seu-email@exemplo.com';
```

A resposta deve indicar **1 row** (ou "Success" com uma linha alterada). Saia e entre de novo no site: abrirá o painel.
Os próximos funcionários você convida pela aba **Funcionários**.

## Bom saber
- No plano gratuito, o Supabase pode pausar um projeto sem uso por cerca de uma semana. Reative pelo painel.
- O plano gratuito não garante cópias de segurança automáticas. Exporte os dados de vez em quando.
- Convite vencido: a pessoa usa **Esqueci a senha** na tela de entrada.
- Para testar as regras de acesso sem tocar no banco real, veja o começo de `supabase/teste-banco.mjs`.

## Teste depois de ligar
1. Criar conta de cliente, confirmar, entrar, sair e recuperar a senha.
2. Convidar um atendente e um técnico (use outros e-mails seus).
3. Abrir uma ordem sem técnico (deve aparecer em destaque), depois escolher o técnico.
4. Entrar como técnico: só a ordem dele, sem custo.
5. Desativar o técnico: ele perde o acesso na hora.
