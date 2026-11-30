import { supabaseConfig } from './config.js';

export const belts = ['Branca', 'Cinza', 'Amarela', 'Laranja', 'Verde', 'Azul', 'Roxa', 'Marrom', 'Preta'];
export const days = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
export const forms = ['Pix', 'Dinheiro', 'Cartão'];
export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
export const referenceMonth = () => today().slice(0, 7);
export const shiftDate = (date, daysToShift) => {
  const value = new Date(date + 'T12:00:00Z');
  value.setUTCDate(value.getUTCDate() + daysToShift);
  return value.toISOString().slice(0, 10);
};
export const shiftMonth = (month, count) => {
  const value = new Date(month + '-01T12:00:00Z');
  value.setUTCMonth(value.getUTCMonth() + count);
  return value.toISOString().slice(0, 7);
};

let client;

function result(response) {
  if (response.error) throw response.error;
  return response.data;
}

async function getAll(table) {
  const rows = [];
  const sort = table === 'aluno_turma' ? ['aluno_id', 'turma_id'] : table === 'aluno_aula' ? ['aluno_id', 'aula_id'] : ['id'];
  const size = 500;
  for (let offset = 0; ; offset += size) {
    let query = client.from(table).select('*');
    for (const name of sort) query = query.order(name);
    const page = result(await query.range(offset, offset + size - 1));
    rows.push(...page);
    if (page.length < size) return rows;
  }
}

export const store = {
  async init() {
    if (!supabaseConfig.url || !supabaseConfig.publishableKey) throw new Error('Preencha a URL e a chave publicável no .env e rode node configurar.mjs.');
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    client = createClient(supabaseConfig.url, supabaseConfig.publishableKey);
  },
  async profile() {
    const { session } = result(await client.auth.getSession());
    if (!session) return null;
    const profile = result(await client.from('perfil_usuario').select('papel,mestre_id').eq('id', session.user.id).maybeSingle());
    return { papel: profile?.papel, mestre_id: profile?.mestre_id, email: session.user.email };
  },
  async signIn(email, password) { result(await client.auth.signInWithPassword({ email, password })); },
  async signOut() { result(await client.auth.signOut({ scope: 'local' })); },
  async createAccess(body) {
    const { error } = await client.functions.invoke('cadastrar-acesso', { body });
    if (!error) return;
    if (error.context?.status === 404) throw new Error('A função cadastrar-acesso ainda precisa ser publicada no Supabase.');
    const payload = await error.context?.json?.().catch(() => null);
    throw new Error(payload?.message || 'Não foi possível cadastrar o acesso. Tente novamente.');
  },
  async load(role) {
    const tables = ['mestre', 'modalidade', 'turma', 'aula'];
    if (role === 'administrador') tables.push('aluno', 'responsavel', 'aluno_turma', 'aluno_aula', 'graduacao', 'situacao_mensalidade');
    return Object.fromEntries(await Promise.all(tables.map(async table => [table, await getAll(table)])));
  },
  async save(table, values, id) {
    const query = client.from(table);
    return result(await (id ? query.update(values).eq('id', id) : query.insert(values)).select('id').single()).id;
  },
  async saveStudent(id, values, classes, belt) {
    return result(await client.rpc('tatame_salvar_aluno', { p_id: id || null, p_dados: values, p_turmas: classes, p_faixa: belt || null }));
  },
  async enrollLesson(student, lesson, enroll) {
    const values = { aluno_id: student, aula_id: lesson.id, turma_id: lesson.turma_id };
    const query = client.from('aluno_aula');
    result(await (enroll ? query.insert(values) : query.delete().eq('aluno_id', student).eq('aula_id', lesson.id)));
  },
};
