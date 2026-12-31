# GR Net Telecom

Mini site com planos de fibra, recomendação de plano, busca de endereço por CEP e cadastro em três etapas. A página mantém a identidade visual, as ofertas e o número de atendimento do material original.

## Executar e publicar

Abra `index.html` com `app.js` e `cadastro.js` no mesmo diretório. Para hospedar, publique apenas esses três arquivos em HTTPS. O site não exige Node.js na hospedagem.

Para gerar uma página HTML independente e o código unificado da integração opcional, use Node.js 22 ou 24 na raiz do projeto. Não há pacotes a instalar.

```sh
node --test
node build.js
```

O resultado em `dist/index.html` pode ser usado sozinho. O arquivo `dist/Code.gs` é exclusivo para o editor do Apps Script. Edite os arquivos de origem e gere a distribuição novamente sempre que mudar uma regra.

Os testes exercitam os validadores e simulam o formulário, a rede e os serviços do Google. Não enviam cadastros nem mensagens.

## Funcionamento do cadastro

- Nome e sobrenome por extenso, com pelo menos duas letras em cada extremo. Aceita acentos, hífens, apóstrofos e partículas intermediárias. A regra de formato não distingue dois prenomes de um nome seguido de sobrenome.
- O titular precisa completar 18 anos até o dia corrente no horário de Brasília. O limite inferior de data é 01/01/1900 para evitar erros de digitação. Para nascidos em 29/02, a implementação libera em 01/03 quando o aniversário de 18 anos cai em ano sem 29/02.
- O CPF aceita 11 dígitos, com ou sem máscara. Preserva zeros iniciais, rejeita dígitos repetidos e calcula os dois verificadores. O formulário confere novamente todas as etapas ao finalizar.
- O ViaCEP recebe o CEP para a busca do endereço. Se a consulta falhar, o preenchimento manual permanece disponível.
- Com `PLANILHA_URL` vazia, o cliente revisa, copia e cola os dados na conversa com a GR Net. O link abre o WhatsApp com uma mensagem sobre o plano. O envio dos dados completos depende da ação do cliente. A página não mantém um banco de cadastros.
- Com a planilha configurada, o servidor valida os campos antes de gravar. A página só confirma o recebimento após resposta positiva. Se o envio falhar, os campos continuam preenchidos.

## Integração opcional com Google Sheets

1. Prepare uma planilha com uma aba vazia chamada `Cadastros`. Restrinja o acesso à equipe responsável.
2. Em um projeto do Apps Script com V8, cole o conteúdo de `dist/Code.gs`. Nas propriedades do script, cadastre `PLANILHA_ID` com o identificador da planilha.
3. Implante como aplicativo da Web que execute como proprietário e aceite solicitações do público do site. O endereço de envio será público. Avalie controles de abuso e volume antes de disponibilizá-lo.
4. Defina `PLANILHA_URL` em `app.js` com o endereço da implantação terminado em `/exec`. Se usar o HTML independente, gere-o novamente. Nunca coloque chaves ou credenciais no código da página.
5. Teste a implantação com dados fictícios. Confira a primeira linha de títulos, o CPF com zeros iniciais, o retorno de sucesso e a rejeição de menor de idade. Ao atualizar as regras, atualize também a implantação do Apps Script.

## Limites e próximos passos

A idade depende da data declarada. A conferência matemática do CPF não comprova existência, titularidade nem vínculo com a data de nascimento. O atendimento pelo WhatsApp pode receber mensagens fora do formulário. Antes da contratação, confira a identidade do titular e a idade por documento ou serviço autorizado que confronte os três dados.

Para produção, considere um canal de envio com acesso restrito aos dados, prazo de exclusão, controle de tentativas e prevenção de pedidos duplicados. Confirme o número de atendimento, os preços e as condições comerciais antes de publicar.
