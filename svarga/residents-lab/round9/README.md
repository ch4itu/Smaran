# Residents, rounds 8 to 10 (work in progress, not for live use)

**Sealed result.** Round 7 scored 267 of 300 on exam 3 (89%, bar 95%), opened once with its hashes checked. All three exams are now open, so everything below is practice.

| | Round 7 | Round 9 | Round 10 |
|---|---|---|---|
| Exam 1, 200 | 186 | 194 | 190 |
| Exam 2, 300 | 286 | 290 | 288 |
| Exam 3, 300 | 267 | 294 | 288 |
| `talk.json`, 68 new lines of small talk, judged by hand | not run | not run | about 45 |

- **Round 8 and 9:** `note()` now hands the model up to three facts on every subject, not only places. `care()` was rewritten, `turn()` is the one path for a player's words, and unknown names in small letters are caught.
- **Round 10** taught small talk. City answers slipped, and one reply called the resident human. Round 9 is the one to build on.
- **What small talk needs:** matching, not more training. `match-test.py` compares new lines with known questions using `bge-small-en-v1.5` (MIT, 33 million parameters). About 61 of the same 68 land on a fitting reply, by hand. That is an offline test. It is not built into the page yet.

`train_q.py` ran as: round 8 from `tuned7` at 1.6e-4, round 9 from round 8 at 1.3e-4, round 10 from round 9 at 1.4e-4. The rules here are round 10's: round 9's plus the food, doctor and harm lines.
