// ===== ÚNICO ARQUIVO A PREENCHER PARA LIGAR O BANCO DE DADOS =====
// Painel do Supabase > Project Settings > API Keys (e Data API para a URL).
// Use SOMENTE a chave "publishable" (começa com sb_publishable_). Ela pode ser pública.
// NUNCA coloque aqui a chave secret ou service_role.
// Com os dois campos vazios, o site funciona como antes e a área de acesso fica desligada.
window.POLIBIT_BANCO = {
  url: 'https://qdkulvceioaojqcxzmxs.supabase.co',   // ex.: https://abcdefgh.supabase.co
  chave: 'sb_publishable_vehEk1oggH34js5HFMAiCg_4yByFzmt', // ex.: sb_publishable_...
  captcha: '', // chave do SITE do Cloudflare Turnstile (pública). Vazio: sem verificação. Veja supabase/LIGAR.md.
};
