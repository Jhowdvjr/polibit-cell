# Site da Polibit Cell

- `site/`: o que vai para o ar. O catálogo de aparelhos está em `pagina.js`; os cabeçalhos de segurança, em `_headers`.
- `robo/atualizar-precos.mjs`: lê os preços do fornecedor e faz a conta. Margem, mão de obra e taxa ficam no começo do arquivo.
- `.github/workflows/precos.yml`: roda o robô todo dia por volta de 6h17.

## Como ligar

1. Crie um repositório **privado** chamado `polibit-cell` e envie esta pasta inteira, com a pasta oculta `.github`.
2. No GitHub, abra **Actions > Atualizar preços > Run workflow** para testar. Deve aparecer quantos modelos ficaram com preço.
3. No Cloudflare Pages, conecte o repositório, deixe o comando de build vazio e use `site` como pasta de saída.

## Preços que esperam conferência
Se um preço mudar mais de 40%, ou uma marca vier quase sem preços, o robô **não publica** a mudança: mantém o preço antigo por até 5 dias (depois mostra "consultar"), publica o resto e marca a execução como falha para você ser avisado.
Para conferir, abra a execução em **Actions** e leia o resumo. Se os valores estiverem certos, **Run workflow** e escreva em "aprovar": `tudo`, uma marca (`Apple`) ou modelos (`Galaxy A15, iPhone 13`).

Se o robô falhar, os preços antigos continuam por 5 dias. Depois disso o site mostra "Consulte o valor".

Tela e conector têm preço no site. Bateria fica como consulta pelo WhatsApp.
