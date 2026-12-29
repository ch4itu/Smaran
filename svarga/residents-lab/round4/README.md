# Residents, rounds 3 and 4

Answers the review on PR 203. **Still not ready for production.** Nothing in the live city loads this folder.

## Results

| Test | Round 2 | Round 4 |
|---|---|---|
| Reviewer's sealed exam, 200 questions, opened once after the model was frozen | 108 | **159** |
| `dev4.json`, 260 questions with wording kept out of training | not run | 237 |

No exam question appeared in training. The exam is now open, so it can only be used for practice from here. A new sealed exam is needed for the next claim. The exam score uses the reviewer's own phrase lists as given. At least one failure (item 122, zero-based) is a fair answer, and at least one pass (item 194) is not.

Most failures are a plain "I don't know" when the card had the answer, or an answer to a nearby question. Weak spots: questions about two people at once, unusual ways of asking for a name, workplace or present location.

## What changed after the review

1. **Memory.** `resident.mjs` holds the only rules that change a card. The page and tests share it. The model no longer writes state. An event for someone who is not this resident's friend is refused.
2. **Unsupported facts.** A missing field now means "I don't know". "None yet" is its own card line. A cause is only given when the card has one.
3. **Scorer.** `score3.py` checks subject, stance and the requested field. `python3 score3.py` reruns the reviewer's five scoring mistakes and two identity mix-ups.
4. **Isolation.** `train_c.py` lets each question see the card and itself only. `train_c.py ... 0` proves it matches separate prompts.
5. **Friend questions.** Matched questions for self, friend, visitor and strangers.
6. **Holdout.** Practice wording is separate. A few practice wordings still overlap (4 distinct questions).
7. **Coverage.** All cards are used apart from a remainder of fewer than six.
8. **Identity.** One consistent answer: an AI resident, not a human.

Also: names are swapped for stand-ins before the model sees them and put back by code, so a player's name is never misspelt. The last exchange is passed back, so "why?" works.

## Run

`svarga4.gguf` is on the branch `svarga-residents-model`. From this folder, with `npm install` done one level up:

```sh
node test-resident.mjs && python3 score3.py
node run.mjs svarga4.gguf dev4.json out.json && python3 score3.py out.json
python3 ui3.py svarga4.gguf   # one HTML file, about 100 MB
```

`uit3.mjs` is the browser test and needs `playwright` and Chrome. Measured in desktop Chrome on one thread: about 7 seconds to load, 0.6 seconds median reply, 407 MB peak page memory, no network requests. Not tested on a phone.

## Train again

Rounds 1 and 2 first (see the folder above), with `small/` and `tuned2/` left one level up. Then:

```sh
python3 gen.py  && python3 train_c.py ../tuned2 tuned3 train3.json 2.5e-4
python3 gen4.py && python3 train_c.py tuned3 tuned4 train4.json 1.8e-4
cd .. && python3 export.py round4/tuned4 round4/svarga4.gguf Q4_0
```
