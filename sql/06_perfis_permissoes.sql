-- Perfis de acesso e políticas RLS.
-- Execute os arquivos numerados em ordem no SQL Editor do Supabase.

begin;

-- Perfil associado à conta do Supabase Auth.
create table if not exists public.perfil_usuario (
  id uuid primary key references auth.users on delete cascade,
  papel varchar(20) not null check (papel in ('administrador', 'mestre')),
  mestre_id integer references public.mestre,
  check (papel <> 'mestre' or mestre_id is not null)
);

-- Índices de consulta.
create index if not exists tatame_perfil_mestre_idx on public.perfil_usuario (mestre_id);

-- Identificação do administrador e do mestre conectado.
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

-- Permissões das tabelas.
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

-- Acesso às funções internas.
revoke all on all functions in schema tatame_privado from public, anon, authenticated;
grant execute on function tatame_privado.eh_admin(), tatame_privado.meu_mestre(), tatame_privado.hoje() to authenticated;

commit;
