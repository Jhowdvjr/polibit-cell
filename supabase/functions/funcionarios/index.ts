// Convite, troca de cargo e desativação de funcionários (só administrador ativo) e convite de cliente (balcão).
// A chave secreta existe apenas aqui: o Supabase a entrega à função, ela não vai para o site nem para o Git.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';

const CARGOS = ['atendente', 'tecnico', 'gerente', 'administrador'];
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const resposta = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

function chaveSecreta() {
  const novas = Deno.env.get('SUPABASE_SECRET_KEYS');
  return novas ? JSON.parse(novas).default : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

// para onde o link do convite leva
function entrada(req: Request) {
  const site = (Deno.env.get('SITE_URL') || req.headers.get('Origin') || '').replace(/\/$/, '');
  return site ? site + '/entrar.html' : undefined;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return resposta(405, { erro: 'Método não aceito.' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, chaveSecreta(), { auth: { persistSession: false } });

  // quem está pedindo? o token é conferido no servidor do Supabase
  const token = req.headers.get('Authorization')?.replace(/^Bearer /i, '') ?? '';
  const { data: quem } = await admin.auth.getUser(token);
  if (!quem?.user) return resposta(401, { erro: 'Entre novamente.' });
  const { data: eu } = await admin.from('perfis').select('cargo, ativo').eq('id', quem.user.id).single();
  const pedido = await req.json().catch(() => null);
  if (!pedido) return resposta(400, { erro: 'Pedido inválido.' });

  // convite de cliente: o balcão pode; o e-mail vem do cadastro e a conta nasce como cliente
  if (pedido.acao === 'convidar_cliente') {
    if (!eu?.ativo || !['atendente', 'gerente', 'administrador'].includes(eu.cargo)) {
      return resposta(403, { erro: 'Seu cargo não permite essa ação.' });
    }
    const { data: c, error: semCadastro } = await admin.from('clientes')
      .select('nome, telefone, email, usuario_id').eq('id', String(pedido.id ?? '')).single();
    if (semCadastro || !c.email) return resposta(400, { erro: 'Salve o cliente com um e-mail antes.' });
    if (c.usuario_id) return resposta(400, { erro: 'Este cliente já tem conta.' });
    const { error } = await admin.auth.admin.inviteUserByEmail(c.email, {
      data: { nome: c.nome, telefone: c.telefone },
      redirectTo: entrada(req),
    });
    if (error) {
      return resposta(400, {
        erro: error.code === 'email_exists' ? 'Esse e-mail já tem conta.' : 'Convite não enviado: ' + error.message,
      });
    }
    return resposta(200, { ok: true });
  }

  if (!eu?.ativo || eu.cargo !== 'administrador') return resposta(403, { erro: 'Só o administrador pode fazer isso.' });

  if (pedido.acao === 'convidar') {
    const nome = String(pedido.nome ?? '').trim().slice(0, 80);
    const email = String(pedido.email ?? '').trim().toLowerCase();
    if (!nome || !/^\S+@\S+\.\S+$/.test(email) || !CARGOS.includes(pedido.cargo)) {
      return resposta(400, { erro: 'Informe nome, e-mail e cargo.' });
    }
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { nome },
      redirectTo: entrada(req),
    });
    if (error) {
      const jaExiste = error.code === 'email_exists';
      return resposta(400, {
        erro: jaExiste ? 'Esse e-mail já tem conta. Se for da equipe, troque o cargo na lista; se for cliente, use Promover cliente.' : 'Convite não enviado: ' + error.message,
      });
    }
    const { error: falha } = await admin.from('perfis').update({ cargo: pedido.cargo, nome }).eq('id', data.user.id);
    if (falha) return resposta(500, { erro: 'Convite enviado, mas o cargo não foi gravado: ' + falha.message });
    return resposta(200, { ok: true });
  }

  const id = String(pedido.id ?? '');
  if (id === quem.user.id) return resposta(400, { erro: 'Você não pode alterar o próprio acesso.' });
  const { data: alvo } = await admin.from('perfis').select('cargo, ativo').eq('id', id).single();
  if (!alvo) return resposta(404, { erro: 'Pessoa não encontrada.' });

  if (pedido.acao === 'cargo') {
    if (!CARGOS.includes(pedido.cargo)) return resposta(400, { erro: 'Cargo inválido.' });
    const { error } = await admin.from('perfis').update({ cargo: pedido.cargo }).eq('id', id);
    return error ? resposta(400, { erro: error.message }) : resposta(200, { ok: true });
  }

  if (pedido.acao === 'ativo') {
    const ativo = pedido.ativo === true;
    // o banco bloqueia o acesso na hora; o banimento impede novos logins
    const { error } = await admin.from('perfis').update({ ativo }).eq('id', id);
    if (error) return resposta(400, { erro: error.message });
    const { error: falha } = await admin.auth.admin.updateUserById(id, { ban_duration: ativo ? 'none' : '876000h' });
    if (falha) return resposta(500, { erro: 'Acesso alterado, mas o login não: ' + falha.message });
    return resposta(200, { ok: true });
  }

  return resposta(400, { erro: 'Ação desconhecida.' });
});
