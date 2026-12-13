#!/bin/sh
# The Tier III grid (Dec 2026): Iron Universe (timed at goals by marks), Hands Only (at 0.77 and 3 clicks a second) and
# Naked Singularity, at 0.1, 0.25, 0.5, 1 and 2 hours online a day. The fitted player (tools/miner/README.md): the sim's
# online time is 0.79 of the real one (real players spend it less well than the sim), 0.77 clicks a second, Engine 14.
# Each run logs live to sim/grid-<name>.log.
cd "$(dirname "$0")/.."
IRON='"marks":[2e18,1e19,5e19,1e20],"set":{"anomalies.ironUniverse.goal":1e20}'
for h in 0.1 0.25 0.5 1 2; do
    sim=$(awk "BEGIN { print $h * 0.79 }")
    ./node.sh sim/anomaly.mjs "grid-iron-$h" "{\"anomaly\":\"ironUniverse\",\"engineStage\":14,\"hours\":$sim,\"cps\":0.77,\"days\":75,\"quiet\":true,$IRON}" > /dev/null &
    ./node.sh sim/anomaly.mjs "grid-hands-$h" "{\"anomaly\":\"handsOnly\",\"prestige\":true,\"engineStage\":14,\"hours\":$sim,\"cps\":0.77,\"days\":75}" > /dev/null &
    ./node.sh sim/anomaly.mjs "grid-hands3-$h" "{\"anomaly\":\"handsOnly\",\"prestige\":true,\"engineStage\":14,\"hours\":$sim,\"cps\":3,\"days\":75}" > /dev/null &
    ./node.sh sim/anomaly.mjs "grid-naked-$h" "{\"anomaly\":\"nakedSingularity\",\"prestige\":true,\"engineStage\":14,\"hours\":$sim,\"cps\":0.77,\"days\":75}" > /dev/null &
done
wait
echo grid done
