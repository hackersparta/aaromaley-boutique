<?php

namespace Aaromaley\Core\Console;

use Aaromaley\Core\Support\Courier;
use Aaromaley\Core\Support\Shiprocket;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/** Safety net for Shiprocket's webhook: asks for the scans of every parcel still on the road. Runs every 30 minutes. */
class CourierSync extends Command
{
    protected $signature = 'aaromaley:courier-sync {--print : show what was found}';

    protected $description = 'Pull tracking for open Shiprocket parcels (in case a webhook update was missed)';

    public function handle(Shiprocket $sr): int
    {
        if (! $sr->configured()) {
            return self::SUCCESS;
        }

        $open = DB::table('aaromaley_courier_bookings')
            ->where('status', 'booked')->whereNotNull('awb')->where('awb', '!=', '')
            ->where('created_at', '>', now()->subDays(60))
            ->where(fn ($q) => $q->whereNull('last_status_code')->orWhereNotIn('last_status_code', ['DLV', 'RDL', 'CAN']))
            ->orderBy('id')->limit(100)->get(['awb']);

        $checked = $new = 0;

        foreach ($open as $b) {
            $data = $sr->track($b->awb);

            if ($data === null) {
                continue;
            }

            $events = [];

            foreach ((array) ($data['shipment_track_activities'] ?? []) as $a) {
                $label = (string) ($a['sr-status-label'] ?? '');
                $activity = trim((string) ($a['activity'] ?? ''));
                $events[] = [
                    'code' => Courier::mapStatus($label ?: $activity, (int) ($a['sr-status'] ?? 0) ?: null),
                    'text' => $activity ?: $label,
                    'to'   => (string) ($a['location'] ?? ''),
                    'at'   => Courier::parseTime($a['date'] ?? null),
                ];
            }

            $checked++;
            $new += $events ? Courier::ingest($b->awb, $events) : 0;
        }

        if ($this->option('print')) {
            $this->line("Checked {$checked} parcel(s), {$new} new scan(s).");
        }

        return self::SUCCESS;
    }
}
