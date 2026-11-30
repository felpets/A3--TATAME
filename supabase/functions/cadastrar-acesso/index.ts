import { createClient } from 'npm:@supabase/supabase-js@2.120.0';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const authOptions = { persistSession: false, autoRefreshToken: false };

function respond(status: number, message: string) {
  return Response.json({ message }, { status, headers });
}

function defaultKey(dictionary: string, legacy: string) {
  const keys = Deno.env.get(dictionary);
  return (keys ? JSON.parse(keys).default : undefined) || Deno.env.get(legacy);
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return respond(405, 'Use POST para cadastrar um acesso.');

  const token = /^Bearer ([^\s]+)$/i.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (!token) return respond(401, 'Entre novamente para cadastrar um acesso.');

  try {
    const url = Deno.env.get('SUPABASE_URL');
    const publicKey = defaultKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
    if (!url || !publicKey) return respond(503, 'A função de cadastro precisa da configuração do Supabase.');
    const caller = createClient(url, publicKey, {
      auth: authOptions,
      global: { headers: { Authorization: 'Bearer ' + token } },
    });

    const { data: { user }, error: authError } = await caller.auth.getUser(token);
    if (authError || !user) return respond(401, 'Entre novamente para cadastrar um acesso.');

    const body = await request.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return respond(400, 'Informe um e-mail válido.');
    }
    const password = body?.password;
    if (typeof password !== 'string' || password.trim() === '' ||
        password.length < 8 || new TextEncoder().encode(password).length > 72) {
      return respond(400, 'Informe uma senha de pelo menos 8 caracteres e até 72 bytes.');
    }
    const papel = body?.papel;
    if (papel !== 'administrador' && papel !== 'mestre') return respond(400, 'Selecione um perfil válido.');
    const mestreId = papel === 'mestre' ? body.mestre_id : null;
    if (papel === 'mestre' && (!Number.isInteger(mestreId) || mestreId < 1 || mestreId > 2147483647)) {
      return respond(400, 'Selecione o mestre associado ao acesso.');
    }

    const { data: validation, error: validationError } = await caller.rpc('tatame_validar_novo_acesso', {
      p_mestre_id: mestreId,
    });
    if (validationError) return respond(503, 'O cadastro de acessos está indisponível no banco.');
    if (validation === 'sem_permissao') return respond(403, 'Somente administradores podem cadastrar acessos.');
    if (validation === 'mestre_inexistente') return respond(400, 'Selecione um mestre cadastrado.');
    if (validation !== 'ok') return respond(503, 'O cadastro de acessos está indisponível no banco.');

    const secretKey = defaultKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
    if (!secretKey) return respond(503, 'A função de cadastro precisa da configuração do Supabase.');
    const admin = createClient(url, secretKey, { auth: authOptions });
    const { error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      app_metadata: { tatame_novo_acesso: { autor_id: user.id, papel, mestre_id: mestreId } },
    });

    if (error?.code === 'email_exists' || error?.code === 'user_already_exists') {
      return respond(409, 'Já existe uma conta com esse e-mail.');
    }
    if (error?.code === 'weak_password') {
      return respond(400, 'A senha não atende à política de segurança do Supabase.');
    }
    if (error) {
      console.error('Falha ao criar acesso:', error.code ?? error.status);
      return respond(500, 'Não foi possível criar a conta. Tente novamente.');
    }
    return respond(201, 'Acesso cadastrado.');
  } catch {
    return respond(500, 'Não foi possível criar a conta. Tente novamente.');
  }
});
