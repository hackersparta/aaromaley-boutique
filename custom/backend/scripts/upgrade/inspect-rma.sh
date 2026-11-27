#!/bin/sh
# Compares how the RMA (returns) contracts are named/registered in this Bagisto install.
cd /var/www/html
echo "--- RMA contracts"; ls packages/Webkul/RMA/src/Contracts 2>&1 | head -20
echo "--- RMA models"; ls packages/Webkul/RMA/src/Models 2>&1 | head -20
echo "--- RMA module provider models"; grep -n "models\|Models" packages/Webkul/RMA/src/Providers/ModuleServiceProvider.php 2>&1 | head -20
echo "--- concord registers RMA?"; grep -n "RMA" config/concord.php
echo "--- api references to RMA contracts"; grep -rhoE "Webkul\\\\RMA\\\\Contracts\\\\[A-Za-z]+" vendor/bagisto/bagisto-api/src | sort | uniq -c
