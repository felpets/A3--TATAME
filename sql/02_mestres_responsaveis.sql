-- Cadastros de mestres e responsáveis.
-- Execute os arquivos numerados em ordem no SQL Editor do Supabase.

begin;

-- Mestres da academia.
create table if not exists public.mestre (
  id integer generated always as identity primary key,
  nome varchar(100) not null check (btrim(nome) <> ''),
  rg_cpf varchar(20) not null unique check (btrim(rg_cpf) <> ''),
  faixa varchar(30) not null check (btrim(faixa) <> '')
);

-- Responsáveis pelos alunos.
create table if not exists public.responsavel (
  id integer generated always as identity primary key,
  nome varchar(100) not null check (btrim(nome) <> ''),
  cpf varchar(14) not null unique check (cpf ~ '^[0-9]{11}$'),
  telefone varchar(20) not null check (btrim(telefone) <> '')
);

-- Ativa a proteção das tabelas já nesta etapa.
alter table public.mestre enable row level security;
alter table public.responsavel enable row level security;

commit;
