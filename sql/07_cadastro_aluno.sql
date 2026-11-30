-- Função de cadastro e edição de alunos usada pelo site.
-- Execute os arquivos numerados em ordem no SQL Editor do Supabase.

begin;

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

-- Permissão para chamar a função pela API.
revoke all on function public.tatame_salvar_aluno(integer, jsonb, integer[], text) from public, anon;
grant execute on function public.tatame_salvar_aluno(integer, jsonb, integer[], text) to authenticated;

commit;
