-- Cadastro dos alunos, matrículas e graduações.
-- Execute os arquivos numerados em ordem no SQL Editor do Supabase.

begin;

-- Dados do aluno.
create table if not exists public.aluno (
  id integer generated always as identity primary key,
  nome varchar(100) not null check (btrim(nome) <> ''),
  cpf varchar(14) not null unique check (cpf ~ '^[0-9]{11}$'),
  rg varchar(20) not null check (btrim(rg) <> ''),
  telefone varchar(20) not null check (btrim(telefone) <> ''),
  endereco varchar(255) not null check (btrim(endereco) <> ''),
  data_nasc date not null,
  data_matricula date not null default tatame_privado.hoje(),
  email varchar(254),
  observacoes varchar(500),
  ativo boolean not null default true,
  mestre_id integer not null references public.mestre,
  responsavel_id integer references public.responsavel,
  check (data_nasc >= date '1900-01-01' and data_nasc <= data_matricula),
  check (data_nasc + interval '18 years' <= tatame_privado.hoje() or responsavel_id is not null)
);

-- Vínculos do aluno com turmas e aulas.
create table if not exists public.aluno_turma (
  aluno_id integer references public.aluno,
  turma_id integer references public.turma,
  primary key (aluno_id, turma_id)
);

create table if not exists public.aluno_aula (
  aluno_id integer not null,
  aula_id integer not null,
  turma_id integer not null,
  primary key (aluno_id, aula_id),
  foreign key (aluno_id, turma_id) references public.aluno_turma on delete cascade,
  foreign key (aula_id, turma_id) references public.aula (id, turma_id)
);

-- Histórico de faixas e graus.
create table if not exists public.graduacao (
  id integer generated always as identity primary key,
  aluno_id integer not null references public.aluno,
  modalidade_id integer not null references public.modalidade,
  faixa varchar(30) not null check (btrim(faixa) <> ''),
  graus integer not null default 0 check (graus between 0 and 10),
  data_registro timestamptz not null default now()
);

-- Ativa a proteção das tabelas já nesta etapa.
alter table public.aluno enable row level security;
alter table public.aluno_turma enable row level security;
alter table public.aluno_aula enable row level security;
alter table public.graduacao enable row level security;

-- Índices de consulta.
create index if not exists tatame_aluno_nome_idx on public.aluno (lower(nome));
create index if not exists tatame_aluno_mestre_idx on public.aluno (mestre_id);
create index if not exists tatame_aluno_responsavel_idx on public.aluno (responsavel_id);
create index if not exists tatame_alunoturma_turma_idx on public.aluno_turma (turma_id);
create index if not exists tatame_alunoaula_aula_idx on public.aluno_aula (aula_id, turma_id);
create index if not exists tatame_alunoaula_turma_idx on public.aluno_aula (aluno_id, turma_id);

-- Índices de consulta.
create index if not exists tatame_graduacao_atual_idx on public.graduacao (aluno_id, modalidade_id, data_registro desc, id desc);
create index if not exists tatame_graduacao_modalidade_idx on public.graduacao (modalidade_id);

-- Normalização de CPF de alunos e responsáveis.
create or replace function tatame_privado.normalizar_cpf()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.cpf := regexp_replace(new.cpf, '[^0-9]', '', 'g');
  return new;
end;
$$;

create or replace trigger tatame_normalizar_cpf before insert or update of cpf on public.aluno
for each row execute function tatame_privado.normalizar_cpf();

create or replace trigger tatame_normalizar_cpf before insert or update of cpf on public.responsavel
for each row execute function tatame_privado.normalizar_cpf();

commit;
