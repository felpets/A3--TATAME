-- TATAME / AGP Team. Execute este arquivo inteiro no SQL Editor do Supabase.
-- Para cadastrar o primeiro administrador na mesma execução, crie a conta
-- em Authentication > Users e informe o e-mail em email_admin ao final.
begin;

create schema if not exists tatame_privado;
revoke all on schema tatame_privado from public, anon;
grant usage on schema tatame_privado to authenticated;

create or replace function tatame_privado.hoje()
returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

create table if not exists public.mestre (
  id integer generated always as identity primary key,
  nome varchar(100) not null check (btrim(nome) <> ''),
  rg_cpf varchar(20) not null unique check (btrim(rg_cpf) <> ''),
  faixa varchar(30) not null check (btrim(faixa) <> '')
);

create table if not exists public.responsavel (
  id integer generated always as identity primary key,
  nome varchar(100) not null check (btrim(nome) <> ''),
  cpf varchar(14) not null unique check (cpf ~ '^[0-9]{11}$'),
  telefone varchar(20) not null check (btrim(telefone) <> '')
);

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

create table if not exists public.pagamento (
  id integer generated always as identity primary key,
  mensalidade_id integer not null unique,
  data_pagamento date not null check (data_pagamento <= tatame_privado.hoje()),
  valor_pago numeric(10,2) not null check (valor_pago > 0 and valor_pago <> 'NaN'::numeric),
  forma varchar(10) not null check (forma in ('Pix', 'Dinheiro', 'Cartão')),
  foreign key (mensalidade_id, valor_pago) references public.mensalidade (id, valor)
);

create table if not exists public.graduacao (
  id integer generated always as identity primary key,
  aluno_id integer not null references public.aluno,
  modalidade_id integer not null references public.modalidade,
  faixa varchar(30) not null check (btrim(faixa) <> ''),
  graus integer not null default 0 check (graus between 0 and 10),
  data_registro timestamptz not null default now()
);

create table if not exists public.perfil_usuario (
  id uuid primary key references auth.users on delete cascade,
  papel varchar(20) not null check (papel in ('administrador', 'mestre')),
  mestre_id integer references public.mestre,
  check (papel <> 'mestre' or mestre_id is not null)
);

create index if not exists tatame_aluno_nome_idx on public.aluno (lower(nome));
create index if not exists tatame_aluno_mestre_idx on public.aluno (mestre_id);
create index if not exists tatame_aluno_responsavel_idx on public.aluno (responsavel_id);
create index if not exists tatame_alunoturma_turma_idx on public.aluno_turma (turma_id);
create index if not exists tatame_alunoaula_aula_idx on public.aluno_aula (aula_id, turma_id);
create index if not exists tatame_alunoaula_turma_idx on public.aluno_aula (aluno_id, turma_id);
create index if not exists tatame_mensalidade_venc_idx on public.mensalidade (vencimento);
create index if not exists tatame_mensalidadeaula_aula_idx on public.mensalidade_aula (aula_id);
create index if not exists tatame_pagamento_data_idx on public.pagamento (data_pagamento);
create index if not exists tatame_graduacao_atual_idx on public.graduacao (aluno_id, modalidade_id, data_registro desc, id desc);
create index if not exists tatame_graduacao_modalidade_idx on public.graduacao (modalidade_id);
create index if not exists tatame_perfil_mestre_idx on public.perfil_usuario (mestre_id);

create or replace function tatame_privado.eh_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.perfil_usuario
    where id = auth.uid() and papel = 'administrador'
  )
$$;

create or replace function tatame_privado.meu_mestre()
returns integer language sql stable security definer set search_path = ''
as $$
  select mestre_id from public.perfil_usuario where id = auth.uid() and papel = 'mestre'
$$;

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

-- O administrador pode ler e gravar os cadastros. Históricos têm acesso de inclusão.
do $$
declare entidade text;
begin
  foreach entidade in array array['mestre','responsavel','modalidade','turma','aluno','aula','aluno_turma','aluno_aula','mensalidade','mensalidade_aula','pagamento','graduacao','perfil_usuario']
  loop
    execute format('alter table public.%I enable row level security', entidade);
    execute format('revoke all on public.%I from public, anon, authenticated', entidade);
    execute format('grant select on public.%I to authenticated', entidade);
    if entidade <> 'perfil_usuario' then
      execute format('grant insert on public.%I to authenticated', entidade);
      execute format('drop policy if exists tatame_admin on public.%I', entidade);
      execute format('create policy tatame_admin on public.%I to authenticated using ((select tatame_privado.eh_admin())) with check ((select tatame_privado.eh_admin()))', entidade);
    end if;
  end loop;
end;
$$;

grant update on public.mestre, public.responsavel, public.modalidade, public.turma, public.aluno, public.aula, public.mensalidade to authenticated;
grant delete on public.aluno_turma, public.aluno_aula to authenticated;
grant usage on sequence public.mestre_id_seq, public.responsavel_id_seq, public.modalidade_id_seq, public.turma_id_seq,
  public.aluno_id_seq, public.aula_id_seq, public.mensalidade_id_seq, public.pagamento_id_seq, public.graduacao_id_seq to authenticated;

drop policy if exists tatame_perfil_proprio on public.perfil_usuario;
create policy tatame_perfil_proprio on public.perfil_usuario for select to authenticated using (id = (select auth.uid()));

drop policy if exists tatame_aula_propria on public.aula;
create policy tatame_aula_propria on public.aula for select to authenticated using (mestre_id = (select tatame_privado.meu_mestre()));

drop policy if exists tatame_mestre_proprio on public.mestre;
create policy tatame_mestre_proprio on public.mestre for select to authenticated using (id = (select tatame_privado.meu_mestre()));

drop policy if exists tatame_turma_do_mestre on public.turma;
create policy tatame_turma_do_mestre on public.turma for select to authenticated using (
  exists (select 1 from public.aula a where a.turma_id = turma.id and a.mestre_id = (select tatame_privado.meu_mestre()))
);

drop policy if exists tatame_modalidade_do_mestre on public.modalidade;
create policy tatame_modalidade_do_mestre on public.modalidade for select to authenticated using (
  exists (select 1 from public.turma t join public.aula a on a.turma_id = t.id
          where t.modalidade_id = modalidade.id and a.mestre_id = (select tatame_privado.meu_mestre()))
);

-- Invoker preserva as políticas RLS das tabelas consultadas.
create or replace view public.situacao_mensalidade with (security_invoker = true) as
select m.*, p.data_pagamento, p.valor_pago, p.forma,
  case when p.id is not null then 'pago'
       when m.vencimento < tatame_privado.hoje() then 'atrasado'
       else 'pendente' end as status
from public.mensalidade m left join public.pagamento p on p.mensalidade_id = m.id;

revoke all on public.situacao_mensalidade from public, anon, authenticated;
grant select on public.situacao_mensalidade to authenticated;

-- Grava aluno, matrículas e graduação inicial na mesma transação.
create or replace function public.tatame_salvar_aluno(
  p_id integer, p_dados jsonb, p_turmas integer[], p_faixa text
)
returns integer language plpgsql security invoker set search_path = ''
as $$
declare
  dados public.aluno := jsonb_populate_record(null::public.aluno, p_dados);
  aluno_id_salvo integer;
begin
  if not tatame_privado.eh_admin() then
    raise exception 'Somente administradores podem salvar alunos.';
  end if;
  if coalesce(cardinality(p_turmas), 0) = 0 then
    raise exception 'Selecione ao menos uma turma.';
  end if;

  if p_id is null then
    insert into public.aluno (nome, cpf, rg, telefone, endereco, data_nasc, data_matricula, email, observacoes, ativo, mestre_id, responsavel_id)
    values (dados.nome, dados.cpf, dados.rg, dados.telefone, dados.endereco, dados.data_nasc, dados.data_matricula,
            dados.email, dados.observacoes, dados.ativo, dados.mestre_id, dados.responsavel_id)
    returning id into aluno_id_salvo;
  else
    update public.aluno
    set nome = dados.nome, cpf = dados.cpf, rg = dados.rg, telefone = dados.telefone,
        endereco = dados.endereco, data_nasc = dados.data_nasc, data_matricula = dados.data_matricula,
        email = dados.email, observacoes = dados.observacoes, ativo = dados.ativo, mestre_id = dados.mestre_id, responsavel_id = dados.responsavel_id
    where id = p_id returning id into aluno_id_salvo;
    if aluno_id_salvo is null then raise exception 'Aluno não encontrado.'; end if;
  end if;

  delete from public.aluno_turma where aluno_id = aluno_id_salvo and not (turma_id = any(p_turmas));
  insert into public.aluno_turma (aluno_id, turma_id)
  select aluno_id_salvo, turma from unnest(p_turmas) as turma
  on conflict do nothing;

  insert into public.graduacao (aluno_id, modalidade_id, faixa)
  select distinct aluno_id_salvo, t.modalidade_id, coalesce(nullif(btrim(p_faixa), ''), 'Branca')
  from public.turma t where t.id = any(p_turmas)
    and not exists (select 1 from public.graduacao g where g.aluno_id = aluno_id_salvo and g.modalidade_id = t.modalidade_id);
  return aluno_id_salvo;
end;
$$;

revoke all on all functions in schema tatame_privado from public, anon, authenticated;
grant execute on function tatame_privado.eh_admin(), tatame_privado.meu_mestre(), tatame_privado.hoje() to authenticated;
revoke all on function public.tatame_salvar_aluno(integer, jsonb, integer[], text) from public, anon;
grant execute on function public.tatame_salvar_aluno(integer, jsonb, integer[], text) to authenticated;

insert into public.modalidade (nome) values ('Judô'), ('Jiu-Jitsu') on conflict do nothing;
insert into public.turma (modalidade_id, categoria)
select m.id, c.categoria from public.modalidade m cross join (values ('Infantil'), ('Adulto')) as c(categoria)
where m.nome in ('Judô', 'Jiu-Jitsu') on conflict do nothing;

do $$
declare
  email_admin text := 'felipe.a.padovani@gmail.com'; -- Preencha com o e-mail da conta já criada no Supabase Auth.
  usuario uuid;
begin
  if btrim(email_admin) <> '' then
    select id into usuario from auth.users where lower(email) = lower(btrim(email_admin));
    if usuario is null then
      raise exception 'Crie primeiro a conta de administrador em Authentication > Users.';
    end if;
    insert into public.perfil_usuario (id, papel) values (usuario, 'administrador')
    on conflict (id) do nothing;
    if not exists (select 1 from public.perfil_usuario where id = usuario and papel = 'administrador') then
      raise exception 'A conta informada já está vinculada a outro perfil.';
    end if;
  end if;
end;
$$;

commit;
notify pgrst, 'reload schema';

-- Para criar um perfil de mestre, entre como administrador e cadastre o mestre
-- em Configurações > Mestres. Crie a conta do mestre no Supabase Auth.
-- Depois rode o exemplo abaixo no SQL Editor com o UUID da conta e o RG/CPF
-- cadastrado. A consulta retorna o vínculo quando encontra o mestre.
-- insert into public.perfil_usuario (id, papel, mestre_id)
-- select 'UUID-DO-USUARIO'::uuid, 'mestre', id
-- from public.mestre where rg_cpf = 'DOCUMENTO_CADASTRADO'
-- returning id, mestre_id;
