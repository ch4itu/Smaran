# Residents, round 7

**Not yet proven for live use.** The bar is 95% on a sealed exam. Both exams so far are open, so the scores below are practice, not proof.

| Practice test | Round 6 | Round 7 |
|---|---|---|
| Exam 2, 300 questions, open | 242 | 286 |
| Exam 1, 200 questions, open | 187 | 186 |
| `dev7.json`, 72 questions | 64 | 67 |

Exam 2's misses guided this round, so its score flatters the model. `dev7.json` uses the same question wordings as round 6's practice set, on new cards. Two of those wordings are now also in training. A new sealed exam is needed. `results/frozen.txt` has the hashes of the model and its rules, taken before that exam was written.

## What is new

1. **The city looks things up.** `note()` in `resident.mjs` finds the place, district, neighbourhood or friend named in the question. If it names none, it looks in the exchange before. It then hands the model one short line, such as "About: Wonder Pier is in Playfield. It is the amusement pier." `places.mjs` holds the main city's named places, taken from the city itself. One slip in a name is understood.
2. **The same code in training and in play.** `notes.mjs` adds the notes to the training data with `note()` itself.
3. **No invented places.** `unheard()` answers when a question names a place or person, with two or more capitals, that the city does not have. An invented name typed in small letters still goes to the model.
4. **A new name is known at once.** When a player says their name, the card has it before the reply is written.
5. **More to copy, less to memorise.** 600 varied tasks, new names, and follow-ups about places, friends and strangers.

## Known weak spots

- "What occupations belong to Otto and Padma respectively?" gets names without jobs.
- Unusual words for work level, thanks and closeness.
- "Feeling lonely and blue over here" is missed by `care()`, which looks for "I am" or "I feel".

## Run

`svarga7.gguf` is on the branch `svarga-residents-model`. From this folder, with `npm install` done one level up:

```sh
node test-resident.mjs && python3 score3.py
node run.mjs svarga7.gguf questions.json out.json && python3 exam_score.py out.json
python3 ui3.py svarga7.gguf   # one HTML file, about 100 MB
```

`run.mjs` is the whole product path: fixed words for hard moments, unknown places, notes, stand-in names, then the model.

Measured in desktop Chrome on one thread: about 7 seconds to load, 1.1 seconds median reply, about 400 MB peak page memory (626 MB in one of four runs), no network requests. Not tested on a phone.

## Train again

After round 6:

```sh
python3 gen7.py && node notes.mjs train7_raw.json train7.json && python3 check.py train7.json
python3 train_q.py ../round6/tuned6 tuned7 train7.json 1.5e-4
cd .. && python3 export.py round7/tuned7 round7/svarga7.gguf Q4_0
```

The notes were made before two later fixes to `note()` (short misspelt names, and exact names first), so a rebuild changes a few of them.
