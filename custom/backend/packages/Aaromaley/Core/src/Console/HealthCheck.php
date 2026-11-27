<?php

namespace Aaromaley\Core\Console;

use Aaromaley\Core\Support\Notifier;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Redis;

/** Infrastructure health: database, Redis, queue backlog, failed jobs, disk space. Runs every 5 minutes. */
class HealthCheck extends Command
{
    protected $signature = 'aaromaley:health-check {--quiet-ok : Do not print passing checks}';

    protected $description = 'Check database, Redis, queue, failed jobs and disk space; alert on problems';

    public function handle(Notifier $notify): int
    {
        $t = config('aaromaley.thresholds');
        $problems = 0;

        $check = function (string $key, string $label, callable $fn) use ($notify, &$problems) {
            try {
                [$ok, $detail] = $fn();
            } catch (\Throwable $e) {
                [$ok, $detail] = [false, $e->getMessage()];
            }

            if ($ok) {
                if (! $this->option('quiet-ok')) {
                    $this->line("<info>✓</info> {$label}: {$detail}");
                }

                return;
            }

            $problems++;
            $this->line("<error>✗</error> {$label}: {$detail}");
            $notify->alert('health:'.$key, Notifier::CRITICAL, "{$label} problem", $detail);
        };

        $check('db', 'Database', function () {
            $start = microtime(true);
            DB::select('select 1');

            return [true, round((microtime(true) - $start) * 1000).' ms'];
        });

        $check('redis', 'Redis', fn () => [Redis::connection()->ping() !== false, 'responding']);

        $check('queue', 'Queue backlog', function () use ($t) {
            $size = Queue::size();

            return [$size <= $t['queue_backlog_max'], "{$size} jobs waiting (limit {$t['queue_backlog_max']}). Is the queue worker running?"];
        });

        $check('failed-jobs', 'Failed jobs', function () use ($t) {
            $n = DB::table('failed_jobs')->where('failed_at', '>=', now()->subHour())->count();

            return [$n < $t['failed_jobs_per_hour'], "{$n} failed in the last hour"];
        });

        $check('disk', 'Disk space', function () use ($t) {
            $free = disk_free_space(storage_path());
            $total = disk_total_space(storage_path());
            $pct = round($free / $total * 100, 1);

            return [$pct >= $t['disk_free_percent_min'], "{$pct}% free (".round($free / 1073741824, 1).' GB)'];
        });

        cache()->put('aaromaley:last-health-check', now()->toIso8601String(), now()->addDay());

        return $problems ? self::FAILURE : self::SUCCESS;
    }
}
