# usage: bash exam.sh exam13.json out.json   the frozen pair on a new exam: the matcher, the model (fresh), and what the player sees
set -e; (cd ../v11 && node run.mjs svarga11.gguf "$OLDPWD/$1" /tmp/model.json); node runboth.mjs kit.bin - /tmp/model.json "$2"
