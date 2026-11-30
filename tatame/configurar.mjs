import { readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const envPath = new URL('./.env', import.meta.url);
let env = {};
try {
  env = parseEnv(readFileSync(envPath, 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const url = (process.env.SUPABASE_URL ?? env.SUPABASE_URL ?? '').trim();
const publishableKey = (process.env.SUPABASE_PUBLISHABLE_KEY ?? env.SUPABASE_PUBLISHABLE_KEY ?? '').trim();

const projectUrl = URL.parse(url);
if (!projectUrl || !['https:', 'http:'].includes(projectUrl.protocol) ||
    projectUrl.username || projectUrl.password || projectUrl.search || projectUrl.hash) {
  throw new Error('Informe a URL do projeto em SUPABASE_URL.');
}
if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey)) {
  throw new Error('Informe a chave publicável sb_publishable_... em SUPABASE_PUBLISHABLE_KEY.');
}

const configPath = new URL('./dist/config.js', import.meta.url);
writeFileSync(configPath, `export const supabaseConfig = ${JSON.stringify({ url, publishableKey }, null, 2)};\n`);
console.log('Configuração do Supabase gerada.');
