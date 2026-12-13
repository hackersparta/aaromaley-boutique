<?php

namespace Aaromaley\Core\Support;

use Webkul\Sales\Generators\OrderSequencer;

/**
 * Order numbers for the live shop start at 1001 (owner's choice, 13 Dec 2026, after the test orders were removed).
 * Same as Bagisto's own numbering (last order id + 1), but never below 1001.
 * The orders table's AUTO_INCREMENT was set to 1001 too, so the order number and the order id stay the same.
 */
class OrderNumber extends OrderSequencer
{
    public const FIRST = 1001;

    public function generate(): string
    {
        $next = max($this->lastId + 1, self::FIRST);

        return $this->prefix.sprintf("%0{$this->length}d", $next).$this->suffix;
    }
}
