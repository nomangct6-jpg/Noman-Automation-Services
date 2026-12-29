
    $json = json_encode($records, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        throw new RuntimeException('Could not encode records.');
    }

    $temporaryFile = $databaseFile . '.tmp';
    if (file_put_contents($temporaryFile, $json, LOCK_EX) === false) {
        throw new RuntimeException('Could not write the records file.');
    }
    if (!rename($temporaryFile, $databaseFile)) {
        throw new RuntimeException('Could not replace the records file.');
    }
}

function generateTrackId(array $records): string
{
    do {
        $trackId = 'AW-' . strtoupper(substr(hash('sha256', random_bytes(16)), 0, 12));
    } while (array_filter($records, static fn($record) =>
        isset($record['trackId']) && $record['trackId'] === $trackId
    ));

    return $trackId;
}

try {
    if ($method === 'GET') {
        $records = readRecords($databaseFile);
        $trackId = trim((string) ($_GET['trackId'] ?? ''));

        if ($trackId !== '') {
            $trackId = strtoupper($trackId);
            $match = null;
            foreach ($records as $record) {
                if (($record['trackId'] ?? '') === $trackId) {
                    $match = $record;
                    break;
                }
            }

            if ($match === null) {
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => 'Track ID not found.']);
                exit;
            }

            echo json_encode(['success' => true, 'record' => $match]);
            exit;
        }

        echo json_encode(['success' => true, 'records' => $records]);
        exit;
    }

    if ($method === 'POST') {
        $input = json_decode(file_get_contents('php://input') ?: '', true);
        if (!is_array($input)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid JSON request.']);
            exit;
        }

        $requiredFields = ['projectName'];
        foreach ($requiredFields as $field) {
            if (!isset($input[$field]) || trim((string) $input[$field]) === '') {
                http_response_code(422);
                echo json_encode(['success' => false, 'message' => 'Project name is required.']);
                exit;
            }
        }

        $records = readRecords($databaseFile);
        $record = $input;
        $requestedTrackId = strtoupper(trim((string) ($input['trackId'] ?? '')));
        if ($requestedTrackId !== '' && !preg_match('/^AW-[A-Z0-9-]{6,40}$/D', $requestedTrackId)) {
            http_response_code(422);
            echo json_encode(['success' => false, 'message' => 'Invalid Track ID.']);
            exit;
        }
        foreach ($records as $existingRecord) {
            if (($existingRecord['trackId'] ?? '') === $requestedTrackId && $requestedTrackId !== '') {
                http_response_code(409);
                echo json_encode(['success' => false, 'message' => 'Track ID already exists.']);
                exit;
            }
        }

        $record['trackId'] = $requestedTrackId !== '' ? $requestedTrackId : generateTrackId($records);
        $record['projectName'] = trim((string) $record['projectName']);
        $record['status'] = 'Submitted — awaiting contact';
        $record['replyMessage'] = '';
        $record['createdAt'] = gmdate('c');

        if (isset($record['photoIdData']) && is_string($record['photoIdData'])) {
            $record['photoIdData'] = substr($record['photoIdData'], 0, 1600000);
        }

        $records[] = $record;
        writeRecords($databaseFile, $records);

        http_response_code(201);
        echo json_encode(['success' => true, 'record' => $record]);
        exit;
    }

    if ($method === 'DELETE') {
        writeRecords($databaseFile, []);
        echo json_encode(['success' => true, 'message' => 'All records cleared.']);
        exit;
    }

    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed.']);
} catch (Throwable $error) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'The server could not process the request.']);
}
<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$databaseDirectory = __DIR__ . DIRECTORY_SEPARATOR . 'data';
$databaseFile = $databaseDirectory . DIRECTORY_SEPARATOR . 'records.json';

if (!is_dir($databaseDirectory) && !mkdir($databaseDirectory, 0755, true) && !is_dir($databaseDirectory)) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Could not create the data directory.']);
    exit;
}

function readRecords(string $databaseFile): array
{
    if (!file_exists($databaseFile)) {
        return [];
    }

    $json = file_get_contents($databaseFile);
    if ($json === false || trim($json) === '') {
        return [];
    }

    $records = json_decode($json, true);
    return is_array($records) ? $records : [];
}

function writeRecords(string $databaseFile, array $records): void
{