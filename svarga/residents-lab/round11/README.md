# Round 11: English only, one small world

Trained from round 9, 420 steps, on 2,520 cards: lines from the matcher's own bank and what a right answer to them is, details of a resident's day, and Smaran and its apps. English only. 65 MB (Q4_0). Exams 10 to 12 were not used for training; ten very common lines ("thanks", "hello") are in both by chance.

Measured on the 840 English questions of exams 10 to 12 (all opened before, so this is practice, not a pass):

| | right at once | right after a tap | wrong | says it is unsure |
|---|---|---|---|---|
| Round 9 alone | 78.8 | | 21.2 | |
| Round 11 alone | 87.7 | | 12.3 | |
| Matcher alone (first runs) | 60.6 | 28.1 | 3.5 | 7.9 |
| Matcher, round 11 answers when it is unsure | 84.6 | 6.8 | 7.1 | 1.4 |
| Second opinion, strict | 50.6 | 44.8 | 1.2 | 3.5 |
| Second opinion, small talk not checked | 59.4 | 35.1 | 2.4 | 3.1 |

Second opinion: the resident speaks at once only when the matcher and the model say the same. When they differ, the player sees both answers' subjects and taps one. "Right after a tap" counts a question when one of the offered choices is right.

Limits: the last two rules were chosen on these same questions, and the danger rules used in the model's own runs were written after them. A new sealed exam has to confirm it. Not measured: speed and memory on a phone. Not in the live page.

## Built and frozen for exam 13

`matcher/both.mjs` is the second opinion as real code, and `matcher/exam.sh` marks a new exam with it. `matcher/frozen13.sha256` has the hashes of what is frozen. The resident says only the city's own written answers; the model's words are never shown, they only decide whether to speak or to ask.

Practice, on the 840 opened English questions: with the matcher's first runs 57 at once, 33 after a tap, 2.3 wrong. With the matcher as it is now (its rules were written after these exams) 64, 30 and 1.1 wrong.

Test page (`page.mjs`, `uifree.mjs`): the model is a 65 MB file beside the page, fetched only after "Talk freely". In Chrome on the lab machine (one thread) it was ready in 4 seconds and a reply took 1.4 seconds in the middle, 2.2 at most; page memory about 600 MB. A real phone is not measured.

## Exams 13 and 14, first runs (blind, English only)

| | right at once | after a tap | wrong | unsure |
|---|---|---|---|---|
| 13, written by ChatGPT | 66.0 | 24.0 | 2.3 | 7.7 |
| 13, written by a separate agent | 72.3 | 17.0 | 2.7 | 8.0 |
| 14, written by a separate agent, after fixes | 64.0 | 25.7 | 4.7 | 5.7 |

None passes (90 right, under 2 wrong). Fixes for one exam did not carry over to the next. The new rule that lets a resident say "I don't know that" when the model does not know caused 7 of the 14 wrong answers in exam 14: it also fired on small talk and on facts the resident has.
