<?php

declare(strict_types=1);

/**
 * Print an SQL INSERT for a new user (paste it into phpMyAdmin). The password is asked for
 * interactively and only its hash is printed.
 * Usage: php bin/create-user.php LOGIN "Display Name" [user|user_costs|admin]
 */
[$login, $name, $role] = [$argv[1] ?? '', $argv[2] ?? '', $argv[3] ?? 'user'];
if ($login === '' || $name === '' || !in_array($role, ['user', 'user_costs', 'admin'], true)) {
    fwrite(STDERR, "Usage: php bin/create-user.php LOGIN \"Display Name\" [user|user_costs|admin]\n");
    exit(1);
}
fwrite(STDERR, 'Password (min 8 chars): ');
system('stty -echo');
$password = trim((string)fgets(STDIN));
system('stty echo');
fwrite(STDERR, "\n");
if (strlen($password) < 8) {
    fwrite(STDERR, "Password too short.\n");
    exit(1);
}
$q = static fn (string $v): string => "'" . str_replace(["\\", "'"], ["\\\\", "''"], $v) . "'";
echo 'INSERT INTO users (email, password_hash, display_name, role) VALUES ('
    . $q($login) . ', ' . $q(password_hash($password, PASSWORD_DEFAULT)) . ', ' . $q($name) . ', ' . $q($role) . ");\n";
