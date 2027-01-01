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

function inputString(array $input, string $field): string
{
    $value = $input[$field] ?? '';
    return is_scalar($value) ? trim((string) $value) : '';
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

function sendNotificationEmail(array $input, string $subject): bool
{
    $recipient = getenv('CONTACT_EMAIL');
    if ($recipient === false || trim($recipient) === '') {
        $recipient = 'nomangct6@gmail.com';
    }
    if (!filter_var($recipient, FILTER_VALIDATE_EMAIL)) {
        error_log('Form notification email failed: CONTACT_EMAIL is not a valid email address.');
        return false;
    }

    $fieldLabels = [
        'name' => 'Name',
        'clientName' => 'Client name',
        'projectName' => 'Project name',
        'projectType' => 'Project type',
        'projectRelated' => 'Project category',
        'finishingTime' => 'Finishing date',
        'liftTime' => 'Lift time',
        'email' => 'Email',
        'mobileNumber' => 'Mobile number',
        'whatsappNumber' => 'WhatsApp number',
        'country' => 'Country',
        'phone' => 'Phone number',
        'plan' => 'Plan',
        'priority' => 'Priority',
        'deadline' => 'Preferred completion date',
        'details' => 'Details',
        'projectDetails' => 'Project information',
        'feedbackMethod' => 'Feedback method',
        'photoIdName' => 'Photo ID filename',
        'trackId' => 'Track ID',
        'message' => 'Message',
    ];
    $lines = [];
    foreach ($fieldLabels as $field => $label) {
        $value = inputString($input, $field);
        if ($value !== '') {
            $lines[] = $label . ': ' . $value;
        }
    }

    if (inputString($input, 'photoIdData') !== '') {
        $lines[] = 'Photo ID image: uploaded and stored with the project record; not attached to this email.';
    }

    $headers = ['Content-Type: text/plain; charset=UTF-8'];
    $replyTo = inputString($input, 'email');
    if ($replyTo !== '' && filter_var($replyTo, FILTER_VALIDATE_EMAIL)) {
        $headers[] = 'Reply-To: ' . $replyTo;
    }

    $mailWarning = null;
    set_error_handler(static function (int $severity, string $message) use (&$mailWarning): bool {
        if ($severity === E_WARNING) {
            $mailWarning = $message;
            return true;
        }
        return false;
    }, E_WARNING);

    try {
        $sent = mail($recipient, $subject, implode("\r\n", $lines), implode("\r\n", $headers));
    } finally {
        restore_error_handler();
    }

    if (!$sent || $mailWarning !== null) {
        error_log('Form notification email failed.' . ($mailWarning ? ' ' . $mailWarning : ''));
        return false;
    }

    return true;
}

try {
    if ($method === 'GET') {
        $records = readRecords($databaseFile);
        $trackId = strtoupper(trim((string) ($_GET['trackId'] ?? '')));

        if ($trackId !== '') {
            foreach ($records as $record) {
                if (($record['trackId'] ?? '') === $trackId) {
                    echo json_encode(['success' => true, 'record' => $record]);
                    exit;
                }
            }

            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Track ID not found.']);
            exit;
        }

        echo json_encode(['success' => true, 'records' => $records]);
        exit;
    }

    if ($method === 'POST') {
        $input = json_decode(file_get_contents('php://input') ?: '', true);
        if (!is_array($input) && !empty($_POST)) {
            $input = $_POST;
        }
        if (!is_array($input)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid form submission.']);
            exit;
        }

        $aliases = [
            'projectName' => 'project-name',
            'clientName' => 'client-name',
            'projectType' => 'project-type',
            'projectRelated' => 'project-related',
            'finishingTime' => 'finishing-time',
            'liftTime' => 'lift-time',
            'mobileNumber' => 'mobile-number',
            'whatsappNumber' => 'whatsapp-number',
            'projectDetails' => 'project-details',
            'feedbackMethod' => 'feedback-method',
            'photoIdName' => 'photo-id-name',
        ];
        foreach ($aliases as $field => $alias) {
            if (!isset($input[$field]) && isset($input[$alias])) {
                $input[$field] = $input[$alias];
            }
        }
        if (!isset($input['projectName']) && isset($input['project-category'])) {
            $input['projectName'] = $input['project-category'];
        }

        if (isset($_FILES['photo-id']) && ($_FILES['photo-id']['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_OK) {
            if (($_FILES['photo-id']['size'] ?? 0) > 1024 * 1024) {
                http_response_code(422);
                echo json_encode(['success' => false, 'message' => 'The Photo ID must be smaller than 1 MB.']);
                exit;
            }
            $photoContents = file_get_contents($_FILES['photo-id']['tmp_name']);
            if ($photoContents === false) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'The Photo ID could not be read.']);
                exit;
            }
            $input['photoIdName'] = basename((string) $_FILES['photo-id']['name']);
            $input['photoIdData'] = 'data:' . (string) ($_FILES['photo-id']['type'] ?? 'application/octet-stream')
                . ';base64,' . base64_encode($photoContents);
        }

        $type = inputString($input, 'type');
        if ($type === 'contact') {
            foreach (['name', 'email', 'message'] as $field) {
                if (inputString($input, $field) === '') {
                    http_response_code(422);
                    echo json_encode(['success' => false, 'message' => ucfirst($field) . ' is required.']);
                    exit;
                }
            }
            if (!filter_var(inputString($input, 'email'), FILTER_VALIDATE_EMAIL)) {
                http_response_code(422);
                echo json_encode(['success' => false, 'message' => 'Enter a valid email address.']);
                exit;
            }
            if (!sendNotificationEmail($input, 'New contact message')) {
                http_response_code(502);
                echo json_encode(['success' => false, 'message' => 'Email could not be sent. Check the hosting email configuration.']);
                exit;
            }

            echo json_encode(['success' => true, 'message' => 'Message sent.']);
            exit;
        }

        if (!in_array($type, ['booking', 'project-registration'], true)) {
            http_response_code(422);
            echo json_encode(['success' => false, 'message' => 'Unsupported form type.']);
            exit;
        }

        $projectName = inputString($input, 'projectName');
        if ($projectName === '') {
            http_response_code(422);
            echo json_encode(['success' => false, 'message' => 'Project name is required.']);
            exit;
        }
        $email = inputString($input, 'email');
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            http_response_code(422);
            echo json_encode(['success' => false, 'message' => 'Enter a valid email address.']);
            exit;
        }

        $records = readRecords($databaseFile);
        $record = $input;
        $requestedTrackId = strtoupper(inputString($input, 'trackId'));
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
        $record['projectName'] = $projectName;
        $record['status'] = 'Submitted — awaiting contact';
        $record['replyMessage'] = '';
        $record['createdAt'] = gmdate('c');

        if (isset($record['photoIdData']) && is_string($record['photoIdData'])) {
            $record['photoIdData'] = substr($record['photoIdData'], 0, 1600000);
        }

        $subject = $type === 'booking' ? 'New booking request' : 'New project registration';
        if (!sendNotificationEmail($record, $subject)) {
            http_response_code(502);
            echo json_encode(['success' => false, 'message' => 'Email could not be sent. Check the hosting email configuration.']);
            exit;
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
