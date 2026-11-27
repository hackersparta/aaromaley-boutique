<?php

namespace Aaromaley\Core\Console;

use Aaromaley\Core\Support\Notifier;
use Illuminate\Console\Command;
use Symfony\Component\Process\Process;

/** Nightly compressed MySQL dump with retention. Copy storage/backups off the server (S3/Backblaze) in production. */
class Backup extends Command
{
    protected $signature = 'aaromaley:backup';

    protected $description = 'Dump the database to storage/backups and prune old dumps';

    public function handle(Notifier $notify): int
    {
        $dir = config('aaromaley.backups.path');
        @mkdir($dir, 0775, true);

        $db = config('database.connections.mysql');
        $sql = $dir.'/aaromaley-'.now()->format('Y-m-d_His').'.sql';
        $file = $sql.'.gz';

        // dump to a plain file first so a mysqldump failure isn't hidden behind a pipe, then compress
        $p = new Process(['mysqldump', '--single-transaction', '--quick', '--routines', '--no-tablespaces',
            '-h', $db['host'], '-P', (string) $db['port'], '-u', $db['username'], '--result-file='.$sql, $db['database']],
            null, ['MYSQL_PWD' => $db['password']], null, 1800);
        $p->run();

        if ($p->isSuccessful()) {
            $p = new Process(['gzip', '-f', $sql], null, null, null, 600);
            $p->run();
        }
        @unlink($sql);

        if (! $p->isSuccessful() || ! is_file($file) || filesize($file) < 1024) {
            @unlink($file);
            $notify->alert('backup-failed', Notifier::CRITICAL, 'Database backup failed', trim($p->getErrorOutput()) ?: 'Dump was empty.');
            $this->error('Backup failed: '.$p->getErrorOutput());

            return self::FAILURE;
        }

        $keep = now()->subDays(config('aaromaley.backups.keep_days'))->getTimestamp();
        $pruned = 0;
        foreach (glob($dir.'/aaromaley-*.sql.gz') as $old) {
            if (filemtime($old) < $keep) {
                unlink($old);
                $pruned++;
            }
        }

        cache()->put('aaromaley:last-backup', now()->toIso8601String(), now()->addDays(3));
        $this->info('Backup written: '.basename($file).' ('.round(filesize($file) / 1024).' KB), pruned '.$pruned);

        return self::SUCCESS;
    }
}
