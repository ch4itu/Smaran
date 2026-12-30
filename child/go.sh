export MALLOC_ARENA_MAX=2; for n in 1 2 3 4 5 6; do python3 tr.py $1 $2 $3 $4 $5 >> $2.log 2>&1 && break; echo again >> $2.log; sleep 3; done
