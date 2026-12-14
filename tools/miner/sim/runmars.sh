#!/bin/bash
# The Moon from Earth's centre (runmoon.sh's c3-<tag> dump) with a dump at the Moon's centre, then Mars from that dump
# with a dump at Mars's centre, then "all" from it: boreholes on every planet and the whole atom (holes-<tag>.log), for
# one player (args: tag ore [set json for the Mars run]). Delete sim/moonm-<tag>.centre.json to play the Moon again.
cd "$(dirname "$0")/.." || exit 1
tag=$1; ore=$2; set=${3:-\{\}}
[ -f sim/moonm-$tag.centre.json ] || ./node.sh sim/milky.mjs moonm-$tag "{\"ore\":$ore,\"days\":300,\"after\":\"moon\",\"from\":\"c3-$tag\",\"dump\":true}" >/dev/null 2>&1
./node.sh sim/milky.mjs mars-$tag "{\"ore\":$ore,\"days\":400,\"after\":\"mars\",\"from\":\"moonm-$tag\",\"dump\":true,\"set\":$set}" >/dev/null 2>&1
./node.sh sim/milky.mjs holes-$tag "{\"ore\":$ore,\"days\":400,\"after\":\"all\",\"from\":\"mars-$tag\"}" >/dev/null 2>&1
