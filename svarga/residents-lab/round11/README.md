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
