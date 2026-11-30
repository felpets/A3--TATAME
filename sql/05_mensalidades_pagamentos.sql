-- Mensalidades, pagamentos e situação financeira.
-- Execute os arquivos numerados em ordem no SQL Editor do Supabase.

begin;

-- Mensalidades e aulas vinculadas.
create table if not exists public.mensalidade (
  id integer generated always as identity primary key,
  aluno_id integer not null references public.aluno,
  valor numeric(10,2) not null check (valor > 0 and valor <> 'NaN'::numeric),
  competencia date not null check (extract(day from competencia) = 1),
  vencimento date not null,
  unique (aluno_id, competencia),
  unique (id, valor)
);

create table if not exists public.mensalidade_aula (
  mensalidade_id integer references public.mensalidade,
  aula_id integer references public.aula,
  primary key (mensalidade_id, aula_id)
);

-- Quitação das mensalidades.
create table if not exists public.pagamento (
  id integer generated always as identity primary key,
  mensalidade_id integer not null unique,
  data_pagamento date not null check (data_pagamento <= tatame_privado.hoje()),
  valor_pago numeric(10,2) not null check (valor_pago > 0 and valor_pago <> 'NaN'::numeric),
  forma varchar(10) not null check (forma in ('Pix', 'Dinheiro', 'Cartão')),
  foreign key (mensalidade_id, valor_pago) references public.mensalidade (id, valor)
);

-- Ativa a proteção das tabelas já nesta etapa.
alter table public.mensalidade enable row level security;
alter table public.mensalidade_aula enable row level security;
alter table public.pagamento enable row level security;

-- Índices de consulta.
create index if not exists tatame_mensalidade_venc_idx on public.mensalidade (vencimento);
create index if not exists tatame_mensalidadeaula_aula_idx on public.mensalidade_aula (aula_id);
create index if not exists tatame_pagamento_data_idx on public.pagamento (data_pagamento);

-- Validação das mensalidades.
create or replace function tatame_privado.validar_mensalidade()
returns trigger language plpgsql set search_path = ''
as $$
declare aluno_ativo boolean;
begin
  if tg_op = 'UPDATE' then
    if exists (select 1 from public.pagamento where mensalidade_id = old.id) then
      raise exception 'Uma mensalidade quitada não pode ser alterada.';
    end if;
    if new.aluno_id <> old.aluno_id then
      raise exception 'O aluno da mensalidade não pode ser alterado.';
    end if;
  else
    select ativo into aluno_ativo from public.aluno where id = new.aluno_id for share;
    if aluno_ativo is distinct from true then
      raise exception 'Somente alunos ativos podem receber mensalidades.';
    end if;
  end if;
  return new;
end;
$$;

create or replace trigger tatame_validar_mensalidade before insert or update on public.mensalidade
for each row execute function tatame_privado.validar_mensalidade();

-- Validação dos pagamentos.
create or replace function tatame_privado.validar_pagamento()
returns trigger language plpgsql set search_path = ''
as $$
declare total numeric;
begin
  -- Uma atualização na mensalidade e seu pagamento disputam a mesma trava.
  select valor into total from public.mensalidade where id = new.mensalidade_id for update;
  if total is distinct from new.valor_pago then
    raise exception 'O pagamento deve corresponder ao valor integral da mensalidade.';
  end if;
  return new;
end;
$$;

create or replace trigger tatame_validar_pagamento before insert on public.pagamento
for each row execute function tatame_privado.validar_pagamento();

-- Consulta do status financeiro.
-- Invoker preserva as políticas RLS das tabelas consultadas.
create or replace view public.situacao_mensalidade with (security_invoker = true) as
select m.*, p.data_pagamento, p.valor_pago, p.forma,
  case when p.id is not null then 'pago'
       when m.vencimento < tatame_privado.hoje() then 'atrasado'
       else 'pendente' end as status
from public.mensalidade m left join public.pagamento p on p.mensalidade_id = m.id;

revoke all on public.situacao_mensalidade from public, anon, authenticated;
grant select on public.situacao_mensalidade to authenticated;

commit;
