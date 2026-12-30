# goes on from the last saved step if it is stopped
export MALLOC_ARENA_MAX=2
for n in 1 2 3 4 5 6; do S=../v9/tuned9; [ -f tuned11.step ] && S=tuned11; python3 train_q.py $S tuned11 train11.json 1.5e-4 >> t11.log 2>&1 && break; echo "stopped, going on" >> t11.log; sleep 3; done
