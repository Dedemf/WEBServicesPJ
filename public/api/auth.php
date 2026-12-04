<?php
/**
 * Autenticación: login / logout / cambio de clave.
 * POST action=login {username, password} · POST action=logout · POST action=password {current, new}
 */
declare(strict_types=1);
require_once __DIR__ . '/../../config/security.php';
require_same_origin();
start_session();

$method = $_SERVER['REQUEST_METHOD'];
$action = input('action', qparam('action', 40));

if ($method === 'GET' && $action === 'status') {
    rate_limit('auth-status', 120);
    $u = current_user();
    json_out(['ok' => true, 'user' => $u
        ? ['id' => $u['id'], 'username' => $u['username'], 'name' => $u['display_name'], 'role' => $u['role'], 'mustChange' => (bool) $u['must_change_password']]
        : null]);
}

if ($method !== 'POST') json_error('Método no permitido.', 405);
check_csrf();

if ($action === 'login') {
    $ip = client_ip();
    $username = mb_strtolower(input('username'));
    rate_limit('login-ip', 10, 300);
    if (login_blocked($ip, $username)) {
        security_event('login_bloqueado');
        header('Retry-After: ' . max(60, min(3600, (int) env('LOGIN_BLOCK_SECONDS', '600'))));
        json_error('Demasiados intentos. Inténtalo más tarde.', 429);
    }
    $password = input('password');
    if (!preg_match('/^[a-z0-9._-]{3,40}$/D', $username) || $password === '' || mb_strlen($password) > 200
        || strlen($password) > 800 || str_contains($password, "\0")) {
        log_attempt($ip, $username, false);
        json_error('Credenciales inválidas.', 401);
    }
    $st = pdo()->prepare("SELECT id, username, display_name, role, status, password_hash, must_change_password FROM usuarios WHERE username = ?");
    $st->execute([$username]);
    $u = $st->fetch();
    // Hash de prueba público, exclusivamente para igualar el trabajo de bcrypt sin una cuenta.
    $hash = (string) ($u['password_hash'] ?? '$2y$10$y2JZP3RvZc61jgquF2.HE.wrIfL4owA/VYykrGLfzXFsJW/GczpQW');
    $valid = password_verify($password, $hash);
    if (!$u || !$valid || $u['status'] !== 'activo') {
        log_attempt($ip, $username, false);
        security_event('login_fallido');
        json_error('Credenciales inválidas.', 401);
    }
    log_attempt($ip, $username, true);
    session_for_user((int) $u['id'], $hash);
    pdo()->prepare("UPDATE usuarios SET last_login_at = NOW() WHERE id = ?")->execute([$u['id']]);
    audit((int) $u['id'], 'login', 'usuarios', (int) $u['id']);
    json_out(['ok' => true, 'user' => [
        'id' => $u['id'], 'username' => $u['username'],
        'name' => $u['display_name'], 'role' => $u['role'],
        'mustChange' => !empty($u['must_change_password']),
    ], 'csrf' => csrf_token()]);
}

if ($action === 'logout') {
    $u = current_user();
    if ($u) audit((int) $u['id'], 'logout', 'usuarios', (int) $u['id']);
    close_user_session();
    json_out(['ok' => true]);
}

if ($action === 'password') {
    $u = current_user();
    if (!$u) json_error('No autenticado.', 401);
    if (!in_array($u['role'], ['admin', 'editor'], true)) json_error('Sin permiso.', 403);
    rate_limit('cambio-clave', 10, 300);
    $current = input('current');
    $new = input('new');
    $st = pdo()->prepare("SELECT password_hash FROM usuarios WHERE id = ?");
    $st->execute([$u['id']]);
    $previousHash = (string) $st->fetchColumn();
    if (strlen($current) > 800 || str_contains($current, "\0") || !password_verify($current, $previousHash)) {
        security_event('cambio_clave_fallido');
        json_error('La clave actual no es correcta.', 401);
    }
    $newHash = checked_password_hash($new);
    if (password_verify($new, $previousHash)) json_error('Elige una contraseña distinta.', 400);
    $change = pdo()->prepare("UPDATE usuarios SET password_hash = ?, must_change_password = 0 WHERE id = ? AND password_hash = ?");
    $change->execute([$newHash, $u['id'], $previousHash]);
    if ($change->rowCount() !== 1) json_error('La credencial cambió. Inicia sesión de nuevo.', 409);
    session_for_user((int) $u['id'], $newHash);
    audit((int) $u['id'], 'cambio-clave', 'usuarios', (int) $u['id']);
    json_out(['ok' => true, 'csrf' => csrf_token()]);
}

json_error('Acción no válida.', 400);
