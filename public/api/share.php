<?php
/*
 * Condivisione temporanea dei disegni della lavagna.
 *
 * Un solo file, niente database: basta che PHP possa scrivere in questa cartella.
 * Alla prima chiamata crea la cartella data/, protetta da .htaccess.
 *
 *   POST share.php?ttl=1h|1d|7d   corpo: il disegno in JSON, anche compresso con gzip
 *                                 risposta: { url, id, expires }
 *   GET  share.php?id=<id>        il disegno, finché non scade
 *   GET  share.php                { ok: true }: l'endpoint è installato
 *
 * La scadenza è la data di modifica del file salvato (touch nel futuro): un file con la data passata
 * è scaduto e la pulizia lo cancella.
 *
 * Le costanti qui sotto si possono cambiare in share.config.php, nella stessa cartella, senza toccare
 * questo file. Esempio:
 *   <?php
 *   $CONFIG['APP_URL'] = 'https://www.esempio.it/lavagna/';
 *   $CONFIG['MAX_BYTES'] = 10 * 1024 * 1024;
 */

declare(strict_types=1);

// un avviso di PHP in mezzo alla risposta la renderebbe un JSON non valido
ini_set('display_errors', '0');

$CONFIG = [
    // durate ammesse, in secondi
    'TTLS' => ['1h' => 3600, '1d' => 86400, '7d' => 604800],
    // peso massimo di un disegno, una volta decompresso
    'MAX_BYTES' => 30 * 1024 * 1024,
    // spazio massimo occupato da tutti i disegni condivisi
    'MAX_TOTAL' => 500 * 1024 * 1024,
    // condivisioni ammesse per indirizzo IP in un'ora
    'RATE_LIMIT' => 30,
    // indirizzo della lavagna nei link; vuoto: la cartella che contiene api/
    'APP_URL' => '',
];
if (is_file(__DIR__ . '/share.config.php')) require __DIR__ . '/share.config.php';

// PHP 7.4 e 8.0 non hanno array_is_list
if (!function_exists('array_is_list')) {
    function array_is_list(array $a): bool { return $a === [] || array_keys($a) === range(0, count($a) - 1); }
}

const APP_ID = 'lavagna-a-mano-libera';
const KINDS = ['pen', 'hl', 'da', 'er', 'tx', 'im', 'sh'];
const IMAGE_MAGIC = [
    'png' => "\x89PNG\r\n\x1a\n",
    'jpeg' => "\xff\xd8\xff",
    'gif' => 'GIF8',
    'webp' => 'RIFF',
];

$DATA = __DIR__ . '/data';

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Max-Age: 86400');
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
header('Cache-Control: no-store');

function reply(int $code, array $body): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function fail(int $code, string $msg): void { reply($code, ['error' => $msg]); }

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') { http_response_code(204); exit; }

/* ---------- Installazione: la cartella dei dati, chiusa al web ---------- */
function install(string $dir): bool {
    if (!is_dir($dir) && !@mkdir($dir, 0755) && !is_dir($dir)) return false;
    if (!is_dir("$dir/rate") && !@mkdir("$dir/rate", 0755) && !is_dir("$dir/rate")) return false;
    $deny = "# Creato da share.php: i disegni si leggono solo da share.php\n"
        . "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n"
        . "<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n";
    if (!is_file("$dir/.htaccess") && @file_put_contents("$dir/.htaccess", $deny) === false) return false;
    if (!is_file("$dir/index.html")) @file_put_contents("$dir/index.html", '');
    return is_writable($dir);
}
if (!install($DATA)) fail(500, 'La cartella api non è scrivibile: il server deve poterci creare la cartella data.');

/* ---------- Pulizia dei file scaduti, al massimo ogni 10 minuti ---------- */
function cleanup(string $dir, bool $force = false): void {
    $mark = "$dir/.gc";
    if (!$force && is_file($mark) && filemtime($mark) > time() - 600) return;
    @touch($mark);
    $now = time();
    foreach (glob("$dir/*.json.gz") ?: [] as $f) if (@filemtime($f) < $now) @unlink($f);
    foreach (glob("$dir/rate/*") ?: [] as $f) if (@filemtime($f) < $now - 3600) @unlink($f);
    foreach (glob("$dir/*.tmp") ?: [] as $f) if (@filemtime($f) < $now - 3600) @unlink($f);
}
cleanup($DATA);

if ($method === 'GET') {
    if (!isset($_GET['id'])) reply(200, ['ok' => true]);
    $id = (string)$_GET['id'];
    if (!preg_match('/^([a-f0-9]{16})(-[a-z0-9-]{0,60})?$/', $id, $m)) fail(404, 'Il link è scaduto o non esiste.');
    $f = "$DATA/{$m[1]}.json.gz";
    clearstatcache();
    if (!is_file($f)) fail(404, 'Il link è scaduto o non esiste.');
    if (filemtime($f) < time()) { @unlink($f); fail(404, 'Il link è scaduto o non esiste.'); }
    $json = @gzdecode((string)file_get_contents($f));
    if ($json === false) fail(500, 'Il disegno salvato è danneggiato.');
    header('Content-Type: application/json; charset=utf-8');
    header('Expires-At: ' . gmdate('c', filemtime($f)));
    echo $json;
    exit;
}

if ($method !== 'POST') fail(405, 'Metodo non ammesso.');

/* ---------- POST: controlli prima di leggere ---------- */
$ttlKey = (string)($_GET['ttl'] ?? '1d');
if (!isset($CONFIG['TTLS'][$ttlKey])) fail(400, 'Durata non valida.');
$ttl = (int)$CONFIG['TTLS'][$ttlKey];
$max = (int)$CONFIG['MAX_BYTES'];

$len = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
if ($len > $max) fail(413, 'Il disegno è troppo pesante per essere condiviso.');

// limite per indirizzo IP: un file per IP con l'inizio della finestra e il conteggio
function rateCheck(string $dir, int $limit): bool {
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    $f = "$dir/rate/" . sha1($ip);
    $h = @fopen($f, 'c+');
    if (!$h) return true;
    flock($h, LOCK_EX);
    [$start, $count] = array_map('intval', explode(' ', trim((string)stream_get_contents($h)) . ' 0 0'));
    $now = time();
    if ($start < $now - 3600) { $start = $now; $count = 0; }
    $ok = $count < $limit;
    if ($ok) $count++;
    ftruncate($h, 0);
    rewind($h);
    fwrite($h, "$start $count");
    fflush($h);
    flock($h, LOCK_UN);
    fclose($h);
    return $ok;
}

/* ---------- Lettura: il corpo, decompresso se serve, deve essere un solo documento JSON ---------- */
$raw = file_get_contents('php://input', false, null, 0, $max + 1);
if ($raw === false || $raw === '') fail(400, 'Nessun disegno ricevuto.');
if (strlen($raw) > $max) fail(413, 'Il disegno è troppo pesante per essere condiviso.');
if (strncmp($raw, "\x1f\x8b", 2) === 0) {
    // con il limite, un file compresso che si gonfia oltre MAX_BYTES fallisce invece di riempire la memoria
    $raw = @gzdecode($raw, $max + 1);
    if ($raw === false) fail(413, 'Il disegno è troppo pesante o il file compresso non è valido.');
    if (strlen($raw) > $max) fail(413, 'Il disegno è troppo pesante per essere condiviso.');
}
try {
    // tutto il testo deve essere un solo JSON in UTF-8: byte in più, binari o HTML fanno fallire la lettura
    $doc = json_decode($raw, true, 64, JSON_THROW_ON_ERROR);
} catch (JsonException $e) {
    fail(400, 'Il contenuto ricevuto non è un disegno della lavagna.');
}
unset($raw);
if (!is_array($doc) || array_is_list($doc) || ($doc['app'] ?? null) !== APP_ID || !isset($doc['ops']) || !is_array($doc['ops']) || !array_is_list($doc['ops'])) {
    fail(400, 'Il contenuto ricevuto non è un disegno della lavagna.');
}

/* ---------- Controllo campo per campo; il documento salvato si riscrive da qui ---------- */
function isNum($v): bool { return (is_int($v) || is_float($v)) && is_finite((float)$v); }

function numList($v): bool {
    if (!is_array($v) || !array_is_list($v)) return false;
    foreach ($v as $n) if (!isNum($n)) return false;
    return true;
}

// un'immagine data:image/...;base64 il cui contenuto inizia davvero come il formato dichiarato
function validImage($v): bool {
    if (!is_string($v) || !preg_match('#^data:image/(png|jpeg|gif|webp);base64,([A-Za-z0-9+/=]+)$#', $v, $m)) return false;
    $head = base64_decode(substr($m[2], 0, 64), true);
    if ($head === false) return false;
    $magic = IMAGE_MAGIC[$m[1]];
    if (strncmp($head, $magic, strlen($magic)) !== 0) return false;
    if ($m[1] === 'webp' && substr($head, 8, 4) !== 'WEBP') return false;
    return true;
}

function cleanMask($m): ?array {
    if (!is_array($m) || ($m['k'] ?? null) !== 'er' || !numList($m['p'] ?? null) || !numList($m['bb'] ?? null)) return null;
    return ['k' => 'er', 'bb' => $m['bb'], 'p' => $m['p']];
}

// Un oggetto del foglio: k noto, chiavi brevi, valori semplici. data solo per le immagini e solo se è un'immagine
function cleanOp($o): ?array {
    if (!is_array($o) || array_is_list($o) || !in_array($o['k'] ?? null, KINDS, true)) return null;
    $out = [];
    foreach ($o as $key => $v) {
        if (!is_string($key) || !preg_match('/^[a-z]{1,8}$/i', $key)) return null;
        if ($key === 'data') {
            if ($o['k'] !== 'im' || !validImage($v)) return null;
            $out[$key] = $v;
        } elseif ($key === 'masks') {
            if (!is_array($v) || !array_is_list($v)) return null;
            $ms = [];
            foreach ($v as $m) { $c = cleanMask($m); if (!$c) return null; $ms[] = $c; }
            $out[$key] = $ms;
        } elseif (is_string($v)) {
            if (strlen($v) > 100000) return null;
            $out[$key] = $v;
        } elseif (isNum($v) || is_bool($v)) {
            $out[$key] = $v;
        } elseif (numList($v)) {
            $out[$key] = $v;
        } else {
            return null;
        }
    }
    if ($o['k'] === 'im' && !isset($out['data'])) return null;
    return $out;
}

$ops = [];
foreach ($doc['ops'] as $i => $o) {
    $c = cleanOp($o);
    if (!$c) fail(400, 'Il disegno contiene un oggetto non valido (n. ' . ($i + 1) . ').');
    $ops[] = $c;
}

$name = is_string($doc['name'] ?? null) ? trim($doc['name']) : '';
// 200 caratteri al massimo, senza spezzare un carattere UTF-8 (non serve mbstring)
if (preg_match('/^.{0,200}/su', $name, $nm)) $name = $nm[0];
$clean = [];
if (isset($doc['preview'])) {
    if (!validImage($doc['preview'])) fail(400, "L'anteprima del disegno non è un'immagine valida.");
    $clean['preview'] = $doc['preview'];
}
$clean['app'] = APP_ID;
$clean['version'] = isNum($doc['version'] ?? null) ? (int)$doc['version'] : 1;
$clean['name'] = $name;
// lavagna nera: facoltativo, solo il valore true
if (($doc['dark'] ?? null) === true) $clean['dark'] = true;
$pan = $doc['pan'] ?? [];
$clean['pan'] = ['x' => isNum($pan['x'] ?? null) ? $pan['x'] : 0, 'y' => isNum($pan['y'] ?? null) ? $pan['y'] : 0];
$clean['zoom'] = isNum($doc['zoom'] ?? null) ? $doc['zoom'] : 1;
$clean['ops'] = $ops;
unset($doc, $ops);

$json = json_encode($clean, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);
if ($json === false) fail(400, 'Il contenuto ricevuto non è un disegno della lavagna.');
unset($clean);

/* ---------- Spazio e limite per IP ---------- */
cleanup($DATA, true);
$used = 0;
foreach (glob("$DATA/*.json.gz") ?: [] as $f) $used += (int)@filesize($f);
$gz = gzencode($json, 6);
unset($json);
if ($used + strlen($gz) > (int)$CONFIG['MAX_TOTAL']) fail(507, 'Il server di condivisione è pieno: riprova più tardi.');
if (!rateCheck($DATA, (int)$CONFIG['RATE_LIMIT'])) fail(429, 'Troppe condivisioni in poco tempo: riprova tra un po\'.');

/* ---------- Scrittura: nome deciso qui, mai dal client ---------- */
function slug(string $s): string {
    // le lettere accentate più comuni, poi iconv per il resto (su alcuni sistemi traslittera "à" in "`a")
    $s = strtr($s, [
        'à' => 'a', 'á' => 'a', 'â' => 'a', 'ä' => 'a', 'ã' => 'a', 'å' => 'a', 'À' => 'A', 'Á' => 'A', 'Â' => 'A', 'Ä' => 'A',
        'è' => 'e', 'é' => 'e', 'ê' => 'e', 'ë' => 'e', 'È' => 'E', 'É' => 'E', 'Ê' => 'E', 'Ë' => 'E',
        'ì' => 'i', 'í' => 'i', 'î' => 'i', 'ï' => 'i', 'Ì' => 'I', 'Í' => 'I', 'Î' => 'I', 'Ï' => 'I',
        'ò' => 'o', 'ó' => 'o', 'ô' => 'o', 'ö' => 'o', 'õ' => 'o', 'ø' => 'o', 'Ò' => 'O', 'Ó' => 'O', 'Ô' => 'O', 'Ö' => 'O',
        'ù' => 'u', 'ú' => 'u', 'û' => 'u', 'ü' => 'u', 'Ù' => 'U', 'Ú' => 'U', 'Û' => 'U', 'Ü' => 'U',
        'ç' => 'c', 'Ç' => 'C', 'ñ' => 'n', 'Ñ' => 'N', 'ß' => 'ss', 'æ' => 'ae', 'œ' => 'oe',
    ]);
    if (function_exists('iconv')) {
        $t = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s);
        if ($t !== false) $s = $t;
    }
    $s = strtolower($s);
    $s = preg_replace('/[^a-z0-9]+/', '-', $s);
    $s = trim(substr(trim((string)$s, '-'), 0, 60), '-');
    return $s;
}

do {
    $hex = bin2hex(random_bytes(8));
    $file = "$DATA/$hex.json.gz";
} while (file_exists($file));
$tmp = "$DATA/$hex.tmp";
$expires = time() + $ttl;
if (@file_put_contents($tmp, $gz) === false || !@rename($tmp, $file)) {
    @unlink($tmp);
    fail(500, 'Non sono riuscito a salvare il disegno sul server.');
}
@touch($file, $expires);

$s = slug($name);
$id = $hex . ($s !== '' ? "-$s" : '');

$app = (string)$CONFIG['APP_URL'];
if ($app === '') {
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['REQUEST_SCHEME'] ?? '') === 'https'
        || ($_SERVER['SERVER_PORT'] ?? '') === '443';
    $host = $_SERVER['HTTP_HOST'] ?? ($_SERVER['SERVER_NAME'] ?? 'localhost');
    $dir = str_replace('\\', '/', dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '/api/share.php')));
    $app = ($https ? 'https' : 'http') . '://' . $host . rtrim($dir, '/') . '/';
}

reply(200, ['url' => $app . '?s=' . $id, 'id' => $id, 'expires' => gmdate('c', $expires)]);
