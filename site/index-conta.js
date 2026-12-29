// Liga o site principal à conta: link "Entrar" e escolha de um aparelho salvo.
// Sem banco configurado não faz nada. Se algo falhar, o orçamento continua funcionando como antes.
(() => {
const cfg = window.POLIBIT_BANCO || {};
if (!cfg.url || !cfg.chave) return;
const link = document.querySelector('#link-conta');
link.hidden = false;
const temSessao = Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k));
if (!temSessao) return;

const s = document.createElement('script');
s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js';
s.integrity = 'sha384-8iyj9fdzaHyaEbnrpV+/XO7DfQDpyCLUCXjvf8ZUSCdo2V6Tl2aFEkgp+PKsaN+p';
s.crossOrigin = 'anonymous';
s.onload = async () => {
  const sb = window.supabase.createClient(cfg.url, cfg.chave);
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return;
  const { data: p } = await sb.from('perfis').select('nome, cargo, ativo').eq('id', session.user.id).maybeSingle();
  if (!p?.ativo) return;
  link.textContent = p.cargo === 'cliente' ? 'Minha conta' : 'Painel';
  if (p.cargo !== 'cliente') return;
  const { data: aparelhos } = await sb.from('aparelhos').select('id, marca, modelo').order('criado_em');
  const nome = document.querySelector('#nome');
  if (!nome.value) { nome.value = p.nome.slice(0, 60); pinta(); }
  if (!aparelhos?.length) return;
  const sel = document.querySelector('#salvo');
  for (const a of aparelhos) sel.add(new Option(`${a.marca} ${a.modelo}`, a.id));
  document.querySelector('#cx-salvo').hidden = false;
  const usa = () => {
    const a = aparelhos.find((x) => x.id === sel.value);
    if (!a) return;
    document.querySelector('#marca').value = a.marca;
    document.querySelector('#modelo').value = a.modelo;
    document.querySelector('#e-marca').textContent = document.querySelector('#e-modelo').textContent = '';
    pinta(); // função do index.html: atualiza o resumo e o preço
  };
  sel.addEventListener('change', usa);
  const pedido = new URLSearchParams(location.search).get('aparelho');
  if (pedido) { sel.value = pedido; usa(); }
};
document.head.append(s);
})();
