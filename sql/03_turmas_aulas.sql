-- Modalidades, turmas e horários das aulas.
-- Execute os arquivos numerados em ordem no SQL Editor do Supabase.

begin;

-- Modalidades e turmas.
create table if not exists public.modalidade (
  id integer generated always as identity primary key,
  nome varchar(50) not null unique check (btrim(nome) <> '')
);

create table if not exists public.turma (
  id integer generated always as identity primary key,
  categoria varchar(15) not null check (categoria in ('Infantil', 'Adulto')),
  modalidade_id integer not null references public.modalidade,
  unique (modalidade_id, categoria)
);

-- Aulas e horários.
create table if not exists public.aula (
  id integer generated always as identity primary key,
  dia_semana varchar(15) not null check (dia_semana in ('Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo')),
  horario time not null check (horario < time '24:00'),
  valor numeric(10,2) not null check (valor >= 0 and valor <> 'NaN'::numeric),
  mestre_id integer not null references public.mestre,
  turma_id integer not null references public.turma,
  unique (mestre_id, dia_semana, horario),
  unique (turma_id, dia_semana, horario),
  unique (id, turma_id)
);

-- Ativa a proteção das tabelas já nesta etapa.
alter table public.modalidade enable row level security;
alter table public.turma enable row level security;
alter table public.aula enable row level security;

commit;
