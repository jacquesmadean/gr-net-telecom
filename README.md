# GR Net Telecom

O cadastro exige nome e sobrenome, 18 anos completos e CPF com dígitos verificadores válidos. O ViaCEP ajuda a preencher o endereço. O cliente escolhe o plano e o dia de cobrança e envia o cadastro por e-mail.

## Hostinger

1. Usado PHP 8.1 ou superior com cURL e SMTPS ou com OpenSSL e `stream_socket_client`. O envio usa `smtp.hostinger.com` na porta 465 com TLS.
2. Crie `gernet-smtp.php` ao lado de `public_html`, fora da pasta pública e do GitHub. Use permissão 600 e substitua o texto pela senha da caixa do remetente. A variável de ambiente `GERNET_SMTP_PASSWORD`, se definida e preenchida, tem prioridade.

```php
<?php
return <<<'SENHA'
SUBSTITUA_PELA_SENHA_DA_CAIXA
SENHA;
```

3. Publique `cadastro.php`, `style.css`, `script.js` e `index.html` juntos em `public_html`. Mantenha planos, preços e vencimentos iguais na página e no PHP.
4. Abra `/cadastro.php?verificar=1`. `CONFIGURACAO_LIDA` confirma a leitura local sem autenticar nem enviar e-mail. `LEITURA` indica que o PHP não consegue ler o arquivo, `FORMATO` pede revisão do conteúdo e `TRANSPORTE` indica falta de suporte a SMTP seguro.

O sucesso do cadastro indica aceite pelo SMTP. Confira o destino antes de repetir um envio incerto. O limite é de cinco tentativas por IP em dez minutos.
