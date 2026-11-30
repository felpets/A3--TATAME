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
2. Em **SQL Editor → New query**, cole todo o conteúdo de [supabase.sql](supabase.sql). Preencha `email_admin` perto do fim com o e-mail da conta e execute o arquivo inteiro. O script libera o primeiro administrador e cadastra as modalidades Judô e Jiu-Jitsu e as turmas Infantil e Adulto.
3. Em `tatame/.env`, preencha `SUPABASE_URL` com a URL do projeto e `SUPABASE_PUBLISHABLE_KEY` com a chave `sb_publishable_...` indicada em **Connect**. Se o arquivo estiver ausente, copie [.env.example](.env.example) para `.env`. O navegador recebe apenas a URL e a chave publicável, e as políticas RLS se aplicam conforme a sessão.
4. Execute `node configurar.mjs` sempre que alterar o `.env`. O comando gera `dist/config.js` para o navegador. Abra o site pelo servidor local e entre com a conta administrativa.
5. Em **Configurações → Mestres**, cadastre o primeiro mestre. Em **Alunos**, já é possível vincular os alunos a esse mestre e às turmas iniciais.

## Publicar na Vercel

Importe o repositório na Vercel. Se `tatame` estiver dentro de um repositório maior, selecione `tatame` como **Root Directory**. O [vercel.json](vercel.json) configura `node configurar.mjs` como comando de build e `dist/` como diretório de saída.

Em **Settings → Environment Variables**, adicione `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` no ambiente **Production** antes de publicar.

O primeiro acesso é feito com a conta administrativa vinculada por `email_admin`. Para liberar o acesso de um mestre, cadastre o mestre em **Configurações → Mestres**, crie a conta correspondente no Supabase Auth e rode o exemplo no fim de [supabase.sql](supabase.sql) com o UUID da conta e o RG/CPF do mestre. A consulta retorna o vínculo criado. O mestre autenticado verá os horários de suas aulas.

O banco guarda as competências no primeiro dia do mês. A situação de cada mensalidade usa o vencimento e a existência de uma quitação integral. A inativação do aluno preserva os históricos financeiro e de graduação. O indicador semanal abrange hoje e os sete dias seguintes.
