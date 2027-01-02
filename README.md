# GR Net Telecom

O cadastro tem três etapas. O cliente informa os dados pessoais e autoriza o uso deles, preenche o endereço de instalação e escolhe o plano e a data de cobrança mensal. Os dias disponíveis são 05, 10, 15, 20 e 25.

**Enviar cadastro** encaminha o formulário completo por e-mail. O WhatsApp continua disponível para atendimento. A confirmação indica que o SMTP aceitou a mensagem. A entrega na caixa de entrada depende do provedor do destinatário.

## Ativação na Hostinger

1. Confira se a caixa de e-mail indicada em `REMETENTE` no arquivo `cadastro.php` está ativa. Use PHP 8.1 ou superior com cURL e suporte a SMTPS.
2. No gerenciador de arquivos, localize a pasta `public_html` que contém o site. No mesmo nível dela, **fora de public_html**, crie o arquivo privado `gernet-smtp.php`. Ele deve ficar fora do repositório e de todas as pastas acessíveis pela web.
3. Preencha esse arquivo no servidor com a senha da caixa de e-mail. A senha de acesso ao hPanel é independente. Substitua o texto de exemplo e restrinja a leitura ao proprietário (permissão 600).

```php
<?php
return <<<'SENHA'
SUBSTITUA_PELA_SENHA_DA_CAIXA
SENHA;
```

Se a hospedagem já define a variável de ambiente `GERNET_SMTP_PASSWORD` para o PHP, dispense o arquivo privado. A variável tem prioridade. Mantenha a senha fora do GitHub, do HTML, do JavaScript e do chat.

4. Faça uma cópia da versão anterior. Publique `cadastro.php`, `style.css`, `script.js` e por último `index.html` na pasta que atende o subdomínio. Os quatro arquivos ficam juntos. Preserve os demais arquivos do servidor.
5. Abra o site por HTTPS e confira o fluxo. Para um teste de entrega previamente combinado com o destinatário, identifique o pedido como teste e verifique a caixa de entrada e o spam.

## Funcionamento

- O PHP autentica em `smtp.hostinger.com` pela porta 465 com TLS e verificação de certificado. Remetente e destino ficam fixos no servidor.
- O site verifica nome e sobrenome, idade mínima de 18 anos e dígitos verificadores do CPF. Não há consulta à Receita Federal. A busca de endereço envia apenas o CEP ao ViaCEP.
- Se mudar preços, planos ou dias, atualize as opções da página e as listas em `cadastro.php`.
- O servidor limita a cinco tentativas por IP em dez minutos. Nesse período, um cadastro idêntico já aceito retorna sucesso sem novo envio. O controle usa identificadores opacos e horários na pasta temporária do PHP.
- Erros HTTP 422 indicam campos inválidos, 429 indica limite de tentativas ou envio em andamento, 503 indica indisponibilidade de configuração ou serviço e 502 indica falha na confirmação do SMTP. Em caso de dúvida, confira a caixa de destino antes de reenviar.
