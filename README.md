# TATAME · AGP Team

Aplicação web para gestão cadastral e financeira da academia. As telas de dashboard, alunos, cadastro, mensalidades e ficha individual seguem as referências fornecidas. O projeto também inclui relatórios em CSV, mensagens de cobrança copiáveis, responsáveis, turmas, horários e histórico de graduação.

## Abrir o TATAME

Configure primeiro o Supabase conforme a seção abaixo. Em seguida, execute os comandos na pasta `tatame` com Node.js 22.15 ou superior e Python.

```powershell
node configurar.mjs
python -m http.server 8000 --directory dist
```

Abra [localhost:8000](http://localhost:8000) no navegador e entre com sua conta do Supabase Auth.

## Conectar ao Supabase

1. Em **Authentication → Users**, crie a conta inicial com e-mail e senha.
2. Em **SQL Editor → New query**, execute os arquivos da pasta `sql/` na ordem da tabela abaixo. No último arquivo, confira se `email_admin` corresponde ao e-mail da conta inicial antes de executar.
3. Em `tatame/.env`, preencha `SUPABASE_URL` com a URL do projeto e `SUPABASE_PUBLISHABLE_KEY` com a chave `sb_publishable_...` indicada em **Connect**. Se o arquivo estiver ausente, copie [.env.example](.env.example) para `.env`. O navegador recebe apenas a URL e a chave publicável, e as políticas RLS se aplicam conforme a sessão.
4. Execute `node configurar.mjs` sempre que alterar o `.env`. O comando gera `dist/config.js` para o navegador. Abra o site pelo servidor local e entre com a conta administrativa.
5. Em **Configurações → Mestres**, cadastre o primeiro mestre. Em **Alunos**, já é possível vincular os alunos a esse mestre e às turmas iniciais.

| Ordem | Arquivo | Conteúdo |
| --- | --- | --- |
| 01 | [01_base.sql](sql/01_base.sql) | Schema interno e data de referência |
| 02 | [02_mestres_responsaveis.sql](sql/02_mestres_responsaveis.sql) | Cadastro de mestres e responsáveis |
| 03 | [03_turmas_aulas.sql](sql/03_turmas_aulas.sql) | Modalidades, turmas e aulas |
| 04 | [04_alunos.sql](sql/04_alunos.sql) | Alunos, vínculos com turmas e aulas, graduações |
| 05 | [05_mensalidades_pagamentos.sql](sql/05_mensalidades_pagamentos.sql) | Mensalidades, quitação e situação financeira |
| 06 | [06_perfis_permissoes.sql](sql/06_perfis_permissoes.sql) | Perfis e políticas de acesso |
| 07 | [07_cadastro_aluno.sql](sql/07_cadastro_aluno.sql) | Função de cadastro e edição de alunos usada pelo site |
| 08 | [08_dados_iniciais.sql](sql/08_dados_iniciais.sql) | Modalidades e turmas padrão, primeiro administrador |
| 09 | [09_cadastro_acessos.sql](sql/09_cadastro_acessos.sql) | Cadastro de contas pelo administrador |

### Cadastrar acessos pelo TATAME

O primeiro acesso é feito com a conta administrativa vinculada por `email_admin`. Para habilitar **Configurações → Acessos → Novo acesso** em outro projeto, execute [09_cadastro_acessos.sql](sql/09_cadastro_acessos.sql) após os scripts anteriores e publique a Edge Function `cadastrar-acesso` no mesmo projeto Supabase. Com a Supabase CLI autenticada, execute na pasta `tatame`:

```powershell
supabase functions deploy cadastrar-acesso --project-ref REF_DO_PROJETO
```

A função valida a sessão e o perfil de administrador. As chaves privilegiadas vêm do ambiente da Edge Function. Para criar o login de um mestre, cadastre o mestre em **Configurações → Mestres** e selecione-o ao criar o acesso. O mestre autenticado verá os horários de suas aulas.

## Publicar na Vercel

Importe o repositório na Vercel. Se `tatame` estiver dentro de um repositório maior, selecione `tatame` como **Root Directory**. O [vercel.json](vercel.json) configura `node configurar.mjs` como comando de build e `dist/` como diretório de saída.

Em **Settings → Environment Variables**, adicione `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` no ambiente **Production** antes de publicar.

O banco guarda as competências no primeiro dia do mês. A situação de cada mensalidade usa o vencimento e a existência de uma quitação integral. A inativação do aluno preserva os históricos financeiro e de graduação. O indicador semanal abrange hoje e os sete dias seguintes.
