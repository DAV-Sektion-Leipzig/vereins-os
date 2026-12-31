<?php
// Anstoß der Erreichbarkeitsprüfung von außen (Betriebskonzept Abschnitt 8.1).
//
// GitHub startet zeitgesteuerte Läufe zu selten (26.12.2026: 2 statt rund 45 über Nacht). Deshalb startet ein Cronjob
// im Webhosting der Sektion bei Hetzner den Workflow „Erreichbarkeit“. Geprüft und gemeldet wird weiter in GitHub.
//
// Das Skript liegt mit der Datei „github-token.txt“ in einem Ordner AUSSERHALB von public_html. Der Token steht nie im
// Repository. Bei Erfolg schreibt das Skript nichts, bei einem Fehler eine Zeile ohne Token und endet mit Code 1.
// Einrichtung: README.md in diesem Ordner, Abschnitt „Anstoß über Hetzner“.
declare(strict_types=1);

// Nie über den Browser: Schutz, falls der Ordner versehentlich öffentlich liegt.
if (isset($_SERVER['REQUEST_METHOD'])) {
    http_response_code(404);
    exit;
}

const ADRESSE = 'https://api.github.com/repos/DAV-Sektion-Leipzig/vereins-os/actions/workflows/erreichbarkeit.yml/dispatches';
const VERSUCHE = 3;
const PAUSE_SEKUNDEN = 10;

function abbruch(string $grund): never
{
    echo gmdate('Y-m-d H:i:s') . " UTC: Anstoß der Erreichbarkeitsprüfung fehlgeschlagen: $grund\n";
    exit(1);
}

$datei = __DIR__ . '/github-token.txt';
$token = is_readable($datei) ? trim((string) file_get_contents($datei)) : '';
if (!preg_match('/^[A-Za-z0-9_]{20,255}$/', $token)) {
    abbruch('github-token.txt fehlt, ist leer oder enthält keinen gültigen Token.');
}

$grund = '';
for ($versuch = 1; $versuch <= VERSUCHE; $versuch++) {
    $anfrage = curl_init(ADRESSE);
    curl_setopt_array($anfrage, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => '{"ref":"main"}',
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_HTTPHEADER => [
            'Accept: application/vnd.github+json',
            'Authorization: Bearer ' . $token,
            'Content-Type: application/json',
            'User-Agent: erreichbarkeit-anstoss',
            'X-GitHub-Api-Version: 2022-11-28',
        ],
    ]);
    $antwort = curl_exec($anfrage);
    $status = (int) curl_getinfo($anfrage, CURLINFO_RESPONSE_CODE);
    $netzfehler = curl_errno($anfrage);

    if ($antwort !== false && $status >= 200 && $status < 300) {
        exit(0);
    }
    $grund = $antwort === false ? "GitHub nicht erreichbar (curl $netzfehler)" : "GitHub antwortet mit HTTP $status";
    // Falscher oder abgelaufener Token, fehlendes Recht: Wiederholen hilft nicht.
    if ($status >= 400 && $status < 500 && $status !== 429) {
        break;
    }
    if ($versuch < VERSUCHE) {
        sleep(PAUSE_SEKUNDEN);
    }
}
$hinweis = match (true) {
    $status === 401 => ' Token falsch oder abgelaufen.',
    $status === 403, $status === 404 => ' Dem Token fehlt das Recht „Actions: Read and write“ für das Repository.',
    default => '',
};
abbruch("$grund.$hinweis");
