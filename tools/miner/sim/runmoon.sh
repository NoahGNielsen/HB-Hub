#!/bin/bash
# Earth's centre with a dump, then the Moon and Earth holes clicking from that dump, for one player (args: tag ore)
cd "$(dirname "$0")/.." || exit 1
tag=$1; ore=$2
./node.sh sim/milky.mjs c3-$tag "{\"ore\":$ore,\"days\":120,\"after\":\"stop\",\"dump\":true}" >/dev/null 2>&1
./node.sh sim/milky.mjs moon3-$tag "{\"ore\":$ore,\"days\":300,\"after\":\"moon\",\"from\":\"c3-$tag\"}" >/dev/null 2>&1 &
./node.sh sim/milky.mjs holes3-$tag "{\"ore\":$ore,\"days\":200,\"after\":\"active\",\"from\":\"c3-$tag\"}" >/dev/null 2>&1 &
wait
