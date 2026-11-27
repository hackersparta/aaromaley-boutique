<?php
// Sets the password of the first admin user (used on a new server so the local password isn't reused):
//   php scripts/set-admin-password.php '<new password>'
require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

$password = $argv[1] ?? '';
if (strlen($password) < 12) {
    fwrite(STDERR, "Give a password of at least 12 characters.\n");
    exit(1);
}

$admin = DB::table('admins')->orderBy('id')->first();
DB::table('admins')->where('id', $admin->id)->update(['password' => Hash::make($password), 'updated_at' => now()]);
echo "Password updated for {$admin->email}\n";
