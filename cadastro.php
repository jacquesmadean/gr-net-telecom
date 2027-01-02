<?php
declare(strict_types=1);

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const REMETENTE = 'admin@drjacques.com.br';
const DESTINO = 'gersondvd@hotmail.com';
const PLANOS = ['200MB - R$ 69,90', '400MB - R$ 79,90', '500MB - R$ 89,90', '600MB - R$ 99,90'];
const DIAS = ['05', '10', '15', '20', '25'];
const CAMPOS = [
    'nome' => 'Nome', 'cpf' => 'CPF', 'nascimento' => 'Nascimento',
    'telefone' => 'WhatsApp', 'email' => 'E-mail', 'cep' => 'CEP',
    'rua' => 'Rua', 'numero' => 'Número', 'bairro' => 'Bairro',
    'cidade' => 'Cidade', 'referencia' => 'Referência',
    'plano' => 'Plano', 'vencimento' => 'Dia de cobrança', 'lgpd' => 'Uso de dados autorizado',
];

function responder(int $status, array $detalhes = []): void
{
    http_response_code($status);
    echo json_encode(['ok' => $status === 200] + $detalhes, JSON_UNESCAPED_UNICODE);
    exit;
}

function erroCampo(string $campo, string $mensagem): void
{
    responder(422, compact('campo', 'mensagem'));
}

function cpfValido(string $valor): bool
{
    if (!preg_match('/^(?:\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/D', $valor)) return false;
    $cpf = preg_replace('/\D/', '', $valor);
    if (preg_match('/^(\d)\1{10}$/D', $cpf)) return false;
    foreach ([9, 10] as $n) {
        $soma = 0;
        for ($i = 0; $i < $n; $i++) $soma += (int)$cpf[$i] * ($n + 1 - $i);
        $resto = $soma % 11;
        if ((int)$cpf[$n] !== ($resto < 2 ? 0 : 11 - $resto)) return false;
    }
    return true;
}

function validar(array $entrada): array
{
    $dados = [];
    foreach (CAMPOS as $campo => $rotulo) {
        $valor = $entrada[$campo] ?? '';
        if (!is_string($valor) || preg_match('/[\p{Cc}\p{Zl}\p{Zp}]/u', $valor)) {
            erroCampo($campo, 'Confira este campo.');
        }
        $valor = trim($valor);
        $max = ['nome' => 150, 'referencia' => 500, 'email' => 254][$campo] ?? 200;
        if (preg_match_all('/./u', $valor) > $max) erroCampo($campo, "Use até $max caracteres.");
        if ($valor === '' && !in_array($campo, ['referencia', 'email'], true)) {
            erroCampo($campo, 'Preencha este campo.');
        }
        $dados[$campo] = $valor;
    }
    $partes = preg_split('/\s+/u', $dados['nome']);
    if (count($partes) < 2) erroCampo('nome', 'Informe nome e sobrenome.');
    foreach ($partes as $parte) {
        if (!preg_match("/^\p{L}[\p{L}\p{M}]*(?:[-'’‐‑]\p{L}[\p{L}\p{M}]*)*$/u", $parte)) {
            erroCampo('nome', 'Confira a grafia do nome.');
        }
    }
    foreach ([$partes[0], end($partes)] as $parte) {
        if (preg_match('/^(?:d[aeo]|d[ao]s|e)$/iu', $parte) || preg_match_all('/\p{L}/u', $parte) < 2) {
            erroCampo('nome', 'Informe nome e sobrenome por extenso.');
        }
    }
    if (!cpfValido($dados['cpf'])) erroCampo('cpf', 'CPF inválido. Confira os 11 dígitos.');
    $nascimento = DateTimeImmutable::createFromFormat('!Y-m-d', $dados['nascimento']);
    if (!$nascimento || $nascimento->format('Y-m-d') !== $dados['nascimento'] || $dados['nascimento'] < '1900-01-01') {
        erroCampo('nascimento', 'Confira a data de nascimento.');
    }
    if ($nascimento->modify('+18 years') > new DateTimeImmutable('today')) {
        erroCampo('nascimento', 'É preciso ter 18 anos completos.');
    }
    if (!preg_match('/^(?:[1-9]\d{9,10}|\([1-9]\d\) \d{4,5}-\d{4})$/D', $dados['telefone'])) {
        erroCampo('telefone', 'Informe o telefone com DDD.');
    }
    if ($dados['email'] !== '' && !filter_var($dados['email'], FILTER_VALIDATE_EMAIL)) {
        erroCampo('email', 'Confira o e-mail.');
    }
    if (!preg_match('/^\d{5}-?\d{3}$/D', $dados['cep'])) erroCampo('cep', 'Confira o CEP.');
    if ($dados['lgpd'] !== 'Autorizado') erroCampo('lgpd', 'Marque a autorização para continuar.');
    if (!in_array($dados['plano'], PLANOS, true)) erroCampo('plano', 'Escolha um plano.');
    if (!in_array($dados['vencimento'], DIAS, true)) erroCampo('vencimento', 'Escolha o dia de cobrança.');
    $dados['nascimento'] = $nascimento->format('d/m/Y');
    return $dados;
}

function configuracaoIndisponivel(string $codigo): void
{
    // Códigos fixos, sem dados do cliente, endereços de arquivos ou erros do PHP.
    if ($_SERVER['REQUEST_METHOD'] === 'GET') responder(503, ['codigo' => $codigo]);
    error_log('GR Net - ' . $codigo);
    responder(503);
}

function senhaSmtp(): string
{
    $senha = getenv('GERNET_SMTP_PASSWORD');
    if (!is_string($senha) || $senha === '') {
        $pasta = __DIR__;
        while (basename($pasta) !== 'public_html' && dirname($pasta) !== $pasta) {
            $pasta = dirname($pasta);
        }
        if (basename($pasta) !== 'public_html') configuracaoIndisponivel('PASTA');
        $arquivo = dirname($pasta) . '/gernet-smtp.php';
        if (!is_file($arquivo) || !is_readable($arquivo)) configuracaoIndisponivel('LEITURA');
        // Nunca incorporar à resposta texto acidental do arquivo privado.
        ob_start(static fn($texto) => '');
        try {
            $senha = require $arquivo;
        } catch (Throwable $erro) {
            $senha = null;
        } finally {
            ob_end_clean();
        }
    }
    if (!is_string($senha) || trim($senha) === '' || trim($senha) === 'SUBSTITUA_PELA_SENHA_DA_CAIXA') {
        configuracaoIndisponivel('FORMATO');
    }
    return $senha;
}

function temCurlSmtp(): bool
{
    return function_exists('curl_init') && function_exists('curl_version')
        && in_array('smtps', curl_version()['protocols'] ?? [], true);
}

// Usado somente quando o cURL não oferece SMTPS. Nunca repetir uma entrega incerta.
function enviarComTls(string $mensagem, string $senha): bool
{
    $contexto = stream_context_create(['ssl' => [
        'verify_peer' => true, 'verify_peer_name' => true, 'allow_self_signed' => false,
    ]]);
    $limite = microtime(true) + 15;
    $canal = stream_socket_client('ssl://smtp.hostinger.com:465', $erro, $texto, 6, STREAM_CLIENT_CONNECT, $contexto);
    if (!$canal) return false;
    try {
        $trocar = static function (?string $comando, int $codigo) use ($canal, $limite): bool {
            if (microtime(true) >= $limite) return false;
            stream_set_timeout($canal, (int)ceil($limite - microtime(true)));
            if ($comando !== null && fwrite($canal, $comando . "\r\n") !== strlen($comando) + 2) return false;
            for ($i = 0; $i < 50; $i++) {
                $restante = $limite - microtime(true);
                if ($restante <= 0) return false;
                stream_set_timeout($canal, (int)ceil($restante));
                $linha = fgets($canal, 1024);
                if (!$linha || !str_ends_with($linha, "\n") || substr($linha, 0, 3) !== (string)$codigo) return false;
                if ($linha[3] !== '-') return $linha[3] === ' ' || rtrim($linha) === (string)$codigo;
            }
            return false;
        };
        // Cabeçalhos fixos e corpo em base64. Nenhum campo é usado como comando SMTP.
        $ok = $trocar(null, 220)
            && $trocar('EHLO drjacques.com.br', 250)
            && $trocar('AUTH LOGIN', 334)
            && $trocar(base64_encode(REMETENTE), 334)
            && $trocar(base64_encode($senha), 235)
            && $trocar('MAIL FROM:<' . REMETENTE . '>', 250)
            && $trocar('RCPT TO:<' . DESTINO . '>', 250)
            && $trocar('DATA', 354)
            && $trocar($mensagem . '.', 250);
        if ($ok) fwrite($canal, "QUIT\r\n");
        return $ok;
    } finally {
        fclose($canal);
    }
}

function enviar(array $dados, string $senha): bool
{
    $linhas = ['Solicitação de contratação pelo site GR Net Telecom', ''];
    foreach (CAMPOS as $campo => $rotulo) {
        if ($dados[$campo] !== '') $linhas[] = "$rotulo: " . $dados[$campo];
    }
    $mensagem = implode("\r\n", [
        'Date: ' . date(DATE_RFC2822),
        'Message-ID: <' . bin2hex(random_bytes(16)) . '@drjacques.com.br>',
        'From: GR Net Telecom <' . REMETENTE . '>',
        'To: ' . DESTINO,
        'Subject: Novo cadastro - GR Net Telecom',
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        '',
        chunk_split(base64_encode(implode("\r\n", $linhas))),
    ]);

    if (!temCurlSmtp()) return enviarComTls($mensagem, $senha);
    $stream = fopen('php://memory', 'w+');
    fwrite($stream, $mensagem);
    rewind($stream);
    $smtp = curl_init('smtps://smtp.hostinger.com:465');
    try {
        $configurado = curl_setopt_array($smtp, [
            CURLOPT_USERNAME => REMETENTE,
            CURLOPT_PASSWORD => $senha,
            CURLOPT_MAIL_FROM => '<' . REMETENTE . '>',
            CURLOPT_MAIL_RCPT => ['<' . DESTINO . '>'],
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_CONNECTTIMEOUT => 6,
            CURLOPT_TIMEOUT => 15,
            CURLOPT_UPLOAD => true,
            CURLOPT_INFILE => $stream,
            CURLOPT_INFILESIZE => strlen($mensagem),
            CURLOPT_RETURNTRANSFER => true,
        ]);
        return $configurado && curl_exec($smtp) !== false && curl_getinfo($smtp, CURLINFO_RESPONSE_CODE) === 250;
    } finally {
        curl_close($smtp);
        fclose($stream);
    }
}

// Limita as tentativas por origem e evita duplicatas após uma resposta perdida.
// O arquivo temporário contém somente horários e identificadores opacos.
function processar(array $dados, string $senha): void
{
    $origem = hash_hmac('sha256', $_SERVER['REMOTE_ADDR'] ?? '', $senha);
    $id = hash_hmac('sha256', json_encode($dados), $senha);
    $arquivo = fopen(sys_get_temp_dir() . '/gernet-' . $origem, 'c+');
    if (!$arquivo) responder(503);
    if (!flock($arquivo, LOCK_EX | LOCK_NB)) responder(429);
    $agora = time();
    $historico = json_decode(stream_get_contents($arquivo), true) ?: [];
    $historico = array_filter($historico, fn($item) => $item['hora'] > $agora - 600);
    if (in_array($id, array_column($historico, 'enviado'), true)) responder(200);
    if (count($historico) >= 5) responder(429);

    $ok = enviar($dados, $senha);
    $historico[] = ['hora' => time(), 'enviado' => $ok ? $id : null];
    rewind($arquivo);
    ftruncate($arquivo, 0);
    fwrite($arquivo, json_encode(array_values($historico)));
    fclose($arquivo);
    responder($ok ? 200 : 502);
}

try {
    date_default_timezone_set('America/Sao_Paulo');
    $verificar = $_SERVER['REQUEST_METHOD'] === 'GET' && ($_GET['verificar'] ?? '') === '1';
    if (!$verificar && $_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: POST');
        responder(405);
    }
    if (!$verificar) {
        if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') responder(415);
        if (isset($_SERVER['HTTP_SEC_FETCH_SITE']) && $_SERVER['HTTP_SEC_FETCH_SITE'] !== 'same-origin') responder(403);
        $corpo = file_get_contents('php://input', false, null, 0, 16385);
        if (strlen($corpo) > 16384) responder(413);
        $entrada = json_decode($corpo, true, 8);
        if (!is_array($entrada) || ($entrada['site'] ?? '') !== '') responder(400);
        $dados = validar($entrada);
    }

    $senha = senhaSmtp();
    if (!temCurlSmtp() && (!function_exists('stream_socket_client') || !extension_loaded('openssl'))) {
        configuracaoIndisponivel('TRANSPORTE');
    }
    if (!is_writable(sys_get_temp_dir())) configuracaoIndisponivel('TEMPORARIO');
    // Verificação local. Não abre conexão nem tenta autenticação.
    if ($verificar) responder(200, ['codigo' => 'CONFIGURACAO_LIDA']);
    processar($dados, $senha);
} catch (Throwable $erro) {
    configuracaoIndisponivel('INTERNO');
}
