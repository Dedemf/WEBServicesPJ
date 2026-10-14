<?php
/**
 * Autenticación: login / logout / cambio de clave.
 * POST action=login {username, password} · POST action=logout · POST action=password {current, new}
 */
declare(strict_types=1);
require_once __DIR__ . '/../../config/security.php';
start_session();

$method = $_SERVER['REQUEST_METHOD'];
$action = input('action', qparam('action', 40));

if ($method === 'GET' && $action === 'status') {
    $u = current_user();
    json_out(['ok' => true, 'user' => $u
        ? ['id' => $u['id'], 'username' => $u['username'], 'name' => $u['display_name'], 'role' => $u['role']]
        : null]);
}

if ($method !== 'POST') json_error('Método no permitido.', 405);
require_same_origin();

if ($action === 'login') {
    $ip = client_ip();
    $username = mb_substr(input('username'), 0, 40);
    rate_limit('login-ip', 10, 300);
    if (login_blocked($ip, $username)) {
        json_error('Demasiados intentos. Espera 10 minutos.', 429);
    }
    $password = input('password');
    if ($username === '' || $password === '') {
        log_attempt($ip, $username, false);
        json_error('Ingresa usuario y contraseña.', 400);
    }
    // Límite de longitud para evitar DoS por bcrypt con claves gigantes.
    if (mb_strlen($password) > 200) {
        log_attempt($ip, $username, false);
        json_error('Credenciales inválidas.', 401);
    }
    $st = pdo()->prepare("SELECT * FROM usuarios WHERE username = ?");
    $st->execute([$username]);
    $u = $st->fetch();
    // Anti-enumeración por timing: mismo costo aunque el usuario no exista.
    $hash = is_array($u) ? (string) ($u['password_hash'] ?? '') : '';
    if ($hash === '') {
        password_verify($password, '$2y$10$usesometimedummyhashforconstanttimeprotection123456');
        log_attempt($ip, $username, false);
        json_error('Credenciales inválidas.', 401);
    }
    if ($u['status'] !== 'activo' || !password_verify($password, $hash)) {
        log_attempt($ip, $username, false);
        // Respuesta genérica: no revela si el usuario existe.
        json_error('Credenciales inválidas.', 401);
    }
    log_attempt($ip, $username, true);
    session_regenerate_id(true);
    $_SESSION['uid'] = (int) $u['id'];
    $_SESSION['last_activity'] = time();
    pdo()->prepare("UPDATE usuarios SET last_login_at = NOW() WHERE id = ?")->execute([$u['id']]);
    audit((int) $u['id'], 'login', 'usuarios', (int) $u['id']);
    json_out(['ok' => true, 'user' => [
        'id' => $u['id'], 'username' => $u['username'],
        'name' => $u['display_name'], 'role' => $u['role'],
        'mustChange' => !empty($u['must_change_password']),
    ], 'csrf' => csrf_token()]);
}

if ($action === 'logout') {
    check_csrf();
    $u = current_user();
    if ($u) audit((int) $u['id'], 'logout', 'usuarios', (int) $u['id']);
    session_unset();
    session_destroy();
    json_out(['ok' => true]);
}

if ($action === 'password') {
    $u = require_role('admin', 'editor');
    check_csrf();
    rate_limit('cambio-clave', 10, 300);
    $current = input('current');
    $new = input('new');
    if (mb_strlen($new) < 10) json_error('La nueva clave debe tener al menos 10 caracteres.', 400);
    $st = pdo()->prepare("SELECT password_hash FROM usuarios WHERE id = ?");
    $st->execute([$u['id']]);
    if (!password_verify($current, (string) $st->fetchColumn())) {
        json_error('La clave actual no es correcta.', 401);
    }
    pdo()->prepare("UPDATE usuarios SET password_hash = ?, must_change_password = 0 WHERE id = ?")
        ->execute([password_hash($new, PASSWORD_DEFAULT), $u['id']]);
    // Al cambiar clave, regenerar sesión para fijar la nueva credencial.
    session_regenerate_id(true);
    $_SESSION['last_activity'] = time();
    $_SESSION['regenerated_at'] = time();
    audit((int) $u['id'], 'cambio-clave', 'usuarios', (int) $u['id']);
    json_out(['ok' => true]);
}

json_error('Acción no válida.', 400);
