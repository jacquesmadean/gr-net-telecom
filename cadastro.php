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

function senhaSmtp(): string
{
    $senha = getenv('GERNET_SMTP_PASSWORD');
    if (is_string($senha) && $senha !== '') return $senha;

    // O subdomínio pode estar em public_html ou numa subpasta dele.
    $pasta = __DIR__;
    while (basename($pasta) !== 'public_html' && dirname($pasta) !== $pasta) {
        $pasta = dirname($pasta);
    }
    if (basename($pasta) !== 'public_html') return '';
    $arquivo = dirname($pasta) . '/gernet-smtp.php';
    $senha = is_readable($arquivo) ? require $arquivo : '';
    return is_string($senha) ? $senha : '';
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
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: POST');
        responder(405);
    }
    if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') responder(415);
    if (isset($_SERVER['HTTP_SEC_FETCH_SITE']) && $_SERVER['HTTP_SEC_FETCH_SITE'] !== 'same-origin') responder(403);
    $corpo = file_get_contents('php://input', false, null, 0, 16385);
    if (strlen($corpo) > 16384) responder(413);
    $entrada = json_decode($corpo, true, 8);
    if (!is_array($entrada) || ($entrada['site'] ?? '') !== '') responder(400);
    $dados = validar($entrada);
    $senha = senhaSmtp();
    if ($senha === '' || $senha === 'SUBSTITUA_PELA_SENHA_DA_CAIXA' || !function_exists('curl_init') || !in_array('smtps', curl_version()['protocols'], true)) {
        responder(503);
    }
    processar($dados, $senha);
} catch (Throwable $erro) {
    responder(503);
}
