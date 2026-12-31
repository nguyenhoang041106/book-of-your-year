#!/bin/sh
# Runs the vault test lab on this program:  sh lab/lab.sh FOLDER_OF_THE_LAB NEW_FOLDER SEED [more for "try"]
# Before the program the archive of the example is put into the made-up vault, as the importer would have done.
here=$(cd "$(dirname "$0")/.." && pwd)
cd "$1" && folder=$2 seed=$3 && shift 3
exec python3 vault_test_lab.py try "$folder" --seed "$seed" --rules "$here/upgrade-rules.json" --limit 200 \
  --prepare "cp -Rp \"$here/examples/Made-up vault/Life archive\" {vault}/" \
  --run "node \"$here/lab/whole.mjs\" vault {work} {vault}" --undo "test -d {vault}" "$@"
