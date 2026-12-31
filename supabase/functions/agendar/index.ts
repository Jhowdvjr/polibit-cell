// Pedido de horário feito no site: confere o CAPTCHA e grava pela função criar_agendamento, que valida e limita.
// Segredos (Edge Functions > Secrets): TURNSTILE_SECRET e SITE_URL. Desligue "Verify JWT" nesta função.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';

const CAMPOS = ['nome', 'telefone', 'marca', 'modelo', 'defeito', 'observacao', 'dia', 'hora'];

function chaveSecreta() {
  const novas = Deno.env.get('SUPABASE_SECRET_KEYS');
  return novas ? JSON.parse(novas).default : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

Deno.serve(async (req) => {
  const site = (Deno.env.get('SITE_URL') || '').replace(/\/$/, '');
  const CORS = {
    'Access-Control-Allow-Origin': site || '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
  const resposta = (status: number, corpo: unknown) =>
    new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return resposta(405, { erro: 'Método não aceito.' });

  // sem o segredo não há como conferir o CAPTCHA: não grava nada
  const segredo = Deno.env.get('TURNSTILE_SECRET');
  if (!segredo) return resposta(503, { erro: 'Agendamento pelo site desligado.' });

  const texto = await req.text();
  if (texto.length > 4000) return resposta(413, { erro: 'Pedido grande demais.' });
  let pedido;
  try { pedido = JSON.parse(texto); } catch { return resposta(400, { erro: 'Pedido inválido.' }); }

  const prova = new URLSearchParams({ secret: segredo, response: String(pedido?.captcha ?? '') });
  const ip = req.headers.get('cf-connecting-ip');
  if (ip) prova.set('remoteip', ip);
  const conferencia = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: prova })
    .then((r) => r.json()).catch(() => null);
  if (!conferencia?.success) return resposta(403, { erro: 'A verificação de segurança falhou.' });

  const dados = Object.fromEntries(CAMPOS.map((c) => [c, String(pedido?.dados?.[c] ?? '')]));
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, chaveSecreta(), { auth: { persistSession: false } });
  const { error } = await admin.rpc('criar_agendamento', { dados });
  if (!error) return resposta(200, { ok: true });
  // P0001: mensagem escrita por nós no banco, pode aparecer para o cliente
  if (error.code === 'P0001') return resposta(400, { erro: error.message });
  console.error('criar_agendamento', error.code, error.message);
  return resposta(400, { erro: 'Não foi possível registrar o horário.' });
});
