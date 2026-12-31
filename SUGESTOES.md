# Sugestões para avaliar (nada aqui foi aplicado)

## Antes de publicar
1. **Cópia dos dados antes das migrações.** O plano gratuito do Supabase não garante backup. Exporte as tabelas antes de rodar os SQLs.
2. **Guardar o teste de ponta a ponta no projeto.** O teste do painel no navegador está só na pasta temporária e pode ser apagado.

## Garantia
3. **Escrever o que a garantia cobre.** A seção "Garantia" do site está vazia e oculta, e o comprovante cita só o prazo de 90 dias.
4. **Corrigir entrega marcada por engano.** A garantia conta da primeira entrega, mesmo que ela tenha sido um erro. A gestão poderia corrigir essa data, com registro no histórico.
5. **Mostrar a garantia ao cliente** na área "Acompanhar".
6. **Relatório e ordem reaberta.** O relatório usa a última entrega, então uma ordem reaberta muda de mês. Decidir se deve usar a primeira.

## Atendimento
7. **Avisar telefone repetido** no "Novo atendimento" (hoje só o e-mail repetido é barrado).
8. **Busca sem acento:** "Joao" achar "João".
9. **Dados da loja em um só lugar.** Endereço e telefone estão repetidos no site e no comprovante.

## Controle
10. **Mais de um tipo de defeito por ordem.** Hoje é um só, ou "Mais de um", e o relatório não separa os valores.
11. **Registrar no histórico** a troca do tipo de defeito e a edição de aparelho.
12. **CSV com uma linha por ordem**, além do resumo por técnico e defeito.
13. **Funcionário que também é cliente.** Um técnico promovido vê no painel as próprias ordens de cliente.

## Robô, segurança e site (etapa 4)
14. **Domínio próprio.** Definir o endereço antes de divulgar, porque ele entra no compartilhamento, no sitemap e no CAPTCHA.
15. **Perfil da Empresa no Google.** Conferir se endereço, telefone e horário de lá são iguais aos do site.
16. **Rodar os testes a cada envio.** Um fluxo no GitHub Actions rodando `robo/teste-robo.mjs` e `supabase/teste-banco.mjs`.
17. **Conferir também preço estreante.** Um modelo que ganha preço pela primeira vez é publicado direto, sem ter com o que comparar.
18. **Variação em etapas.** Duas altas de 30% em dias seguidos passam, porque cada dia compara com o anterior.
19. **Fontes e biblioteca dentro do site**, sem depender do cdn.jsdelivr.net, o que deixa a política de segurança mais fechada.
