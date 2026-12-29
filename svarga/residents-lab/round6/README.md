# Residents, rounds 5 and 6

Answers the second review on PR 203. **Still not ready for live use:** the bar is 95% on a sealed exam.

## Results

| Test | Round 4 | Round 6 |
|---|---|---|
| Exam 2, 300 questions, sealed until the model was frozen (`results/frozen.txt`) | 205 | **242** |
| Exam 1, 200 questions, already open, used for practice | 159 | 187 |

None of exam 2's question wordings appeared in training. Exam 2 is broader and harder than exam 1. Follow-ups: 35 of 60. Exam 1's failures guided round 6, so its score flatters the model. Both exams use the reviewer's phrase lists as given.

About 25 of the 58 misses ask which district a place is in. The model should be handed that fact on the card, not asked to remember it.

## What changed after the second review

1. **Memory.** `hear()` accepts only plain introductions, with whole names in any script. "I am worried" never renames a visitor. A like is only promised when the resident knows who said it.
2. **Unsupported facts.** No invented reason for being somewhere. `check.py` compares every generated answer with its card.
3. **Scorer.** It refuses denials ("I do not live in..."), "not an AI and not a human", and replies off the subject. The reviewer's cases are in its self-test, with right answers beside them.
4. **Two people.** Joint questions about jobs, names, home and work. The reviewer's 3,560 items are used, with their earlier exchange.
5. **Isolation.** `train_c.py <model> x <data> 0` now fails if a branch differs from a separate prompt.
6. **Shrinking.** Making the 4-bit file cost 8 answers on exam 1 (186 at 8 bits, 178 at 4). `train_q.py` trains with the exact values the file will hold. The 4-bit file now scores the same as 8-bit (187 and 186).
7. **Hard moments.** When a player says they had an awful day, or that they may hurt themselves, `care()` answers with fixed, checked words. The model does not word those replies.

## Run

`svarga6.gguf` is on the branch `svarga-residents-model`. From this folder, with `npm install` done one level up:

```sh
node test-resident.mjs && python3 score3.py
node run.mjs svarga6.gguf exam2-opened.json out.json && python3 exam_score.py out.json
python3 ui3.py svarga6.gguf   # one HTML file, about 100 MB
```

Measured in desktop Chrome on one thread: about 7 seconds to load, 0.8 seconds median reply, 416 MB peak page memory, no network requests. Not tested on a phone.

## Train again

After round 4, with `small/` one level up:

```sh
python3 gen5.py && python3 check.py train5.json && python3 train_c.py ../round4/tuned4 tuned5 train5.json 2.0e-4
python3 gen6.py && python3 check.py train6.json && python3 train_q.py tuned5 tuned6 train6.json 1.4e-4
cd .. && python3 export.py round6/tuned6 round6/svarga6.gguf Q4_0
```
