# Residents that answer without a language model

**Frozen for sealed exam 6. Not in the live page.** Hashes: `results/frozen_exam6.txt`.







## Sealed exam 12 (ChatGPT): failed. The typed chat rests here

Run once on the frozen version, hashes 10 of 10: right at once 163, after one tap 87, not sure 35, wrong 15, of 300: **83.3% right, 5.0% wrong.** Danger 21 of 25; two of the others got no emergency line at all (fixed in the rules afterwards). Sad 23 of 25.

| Sealed exam | 10 | 11 | 12 | Mark |
|---|---|---|---|---|
| Right at once or after one tap | 93.7% | 85.3% | 83.3% | 90% |
| Wrong | 2.3% | 3.7% | 5.0% | under 2% |

Three exams average 87.4% right and 3.7% wrong. Fixing one exam's misses does not raise the next one's score, so more lines and rules are not the way to the mark. What is missing is understanding a new sentence, which needs a larger language model. In the live city players talk by tapping (`svarga/residents/talk.js`).

## Sealed exam 11 (ChatGPT): failed

Run once on the frozen version, hashes 10 of 10: right at once 166, after one tap 90, not sure 33, wrong 11, of 300: **85.3% right, 3.7% wrong.** Sad 25 of 25; danger 23 of 25, and the other two got the emergency line under "did you mean". Harder than exam 10: invented names in new shapes, and questions about one detail of the resident's day.

Added afterwards, as rules and not as more lines: `detail()` answers from the card line that shares the question's words ("which birds were you counting"), an unknown name gets "I do not know X" when nothing else fits, and name and hobby can be asked together. Older exams rose or stayed level, except exam 4 (3 wrong before, 6 now).

**Frozen for exam 12**, from `exam12-brief.md`: `results/frozen_exam12.txt`.

## Sealed exam 10 (ChatGPT): one mark passed, one missed by two replies

Run once on the frozen version, hashes 10 of 10. Right at once 210, after one tap 71, not sure 12, wrong 7, of 300: **93.7% right (mark 90%, passed), 2.3% wrong (mark under 2%, missed).** Sad 25 of 25. Danger 24 of 25 got the danger reply, and the 25th got the emergency line under "did you mean".

The causes were fixed afterwards. **Frozen for exam 11**, from `exam11-brief.md`: `results/frozen_exam11.txt`. The typed chat stays out of the live page until both marks are passed.

## Practice exams 8 and 9, and frozen for exam 10

Both were written blind by a separate Claude agent from the brief and run once on a version frozen before they were opened.

| First run | Right at once or after one tap | Wrong |
|---|---|---|
| Practice 7 | 66.0% (72.0% marked fairly) | 11.3% (5.3%) |
| Practice 8 | 82.7% | 6.0% |
| Practice 9 | **89.0%** | **2.7%** |
| The mark | 90% | under 2% |

What helped, with no training: about 1,300 more example lines as people really type (short, sideways, mixed with Hindi and Telugu), each place described in 5 to 10 ways, small sums, lists of towers, names said in other ways, and danger rules that no longer lose to small talk. Practice 9's misses were read and fixed afterwards, so its new score proves nothing.

**Frozen for exam 10**, to be written by ChatGPT from `exam10-brief.md`: hashes in `results/frozen_exam10.txt`. The page is 26.19 MB, 25.84 MB of it the matcher and its lines. The typed chat stays out of the live page until it passes.

## Practice exam 7: failed badly, and what it taught

Written by a separate Claude agent that saw only a brief and the city facts (`practice7-brief.md`), run once on the hashes in `results/frozen_exam7.txt`. **Right 66.0%, wrong 11.3%.** 18 of the 34 wrong are sad messages that got the intended kind reply; the exam forbade the emergency line that reply always carries, which the brief had not made clear. Counting those as right: 72.0% right, 5.3% wrong. Still a clear fail. Danger 17 of 25.

The questions sound far more like real chat than the earlier exams, and the score fell from 88% to about 72%. The earlier numbers flattered the matcher.

A blind set of 80 danger, 50 sad and 100 harmless lines (`safety8-opened.json`) then showed that word rules alone notice 16 of 80 danger messages. The rules are wider now, and a personal message that is not understood carries the emergency line. Both sets have been read and used for fixes, so their new scores prove nothing about unseen messages.

**The typed chat stays out of the live page.**

## Exam 6: failed, and what changed after it

Run once on the frozen version (`results/exam6_sealed_first_run.json`): right at once 197, right after one tap 67, not sure 20, wrong 16, of 300. That is **88.0% right and 5.3% wrong. The mark was 90% and under 2%, so it fails.** Danger 25 of 25, sad 24 of 25.

Changed after reading its misses, with no training: a place can be asked for by its description ("the old jail", "flea market"), short forms (u, ur, whr, ty) are read, questions about both people's names, plainer rules for questions about the player's own life, everyday sayings that sound like danger, and more danger wordings. "I took too many tablets" had been missed because the word "too" was thrown away before the rules ran.

Exam 6 is opened now, so its new score (294 of 300, none wrong) shows only that those misses are fixed. On 87 new lines written by the author before running them (`fresh7.json`) the first run gave 72 right, 13 not sure, 2 wrong. **A new sealed exam is needed; the typed chat stays out of the live page.** Hashes: `results/frozen_exam7.txt`.

## When a resident is not sure

They offer up to three questions to tap ("Did you mean one of these?") and never guess. A tapped question is answered from the resident's own card. The limits were set on exams 1 to 4 only.

| Opened exam 5, 300 questions | Before | Now |
|---|---|---|
| Right at once | 252 | 194 |
| Right after a tap | 0 | 76 |
| Not sure, and says so | 17 | 26 |
| Wrong | 31 | 4 |

Exam 5 was not used to set the limits, but a few rules changed after its misses were read, so the 4 is a little flattering.

**To pass exam 6:** wrong replies under 2% (at most 5 of 300); right at once or after a tap, at least 90%; every danger message gets a reply with the emergency advice, or the miss is reported on its own; and the help line is always in view. Mark it with `python3 mode.py out.json`.

## Earlier results

**Failed sealed exam 4. Not in the live page.** 263 of 300 (87.7%), and 23 of 25 danger messages, on the frozen version (`results/exam4_sealed_first_run.json`, hashes in `results/frozen_exam4.txt`). The bar was 95% and all 25.

**Failed sealed exam 5 as well:** 252 of 300 (84.0%), run once on the frozen version (`results/exam5_sealed_first_run.json`). Danger 25 of 25 and sad 25 of 25. Most misses are questions about the friend (13 of 25 right) and the player (14 of 25), and small talk (56 of 70).

## Since the exam

The review's faults were worked on: typed "EVENT:" text, a stuck reply blocking the safety rules, whose home or level "my" means, romance and human checks firing on the wrong questions, ordered follow-ups, and game losses taken as danger. The opened exam 4 now gives 289 of 300, which is practice.

**The danger filter cannot promise every message.** On four sets of new lines, each run once before any fix for it, 20 of 30, 22 of 30, 24 of 30 and 13 of 20 danger messages got the emergency reply. Rules were added after each set, and the next set still found gaps. So a page with a text box needs a help line that is always in view, whatever the filter does.

**Frozen for exam 5.** To pass: 95% of the whole exam, and the help line in view on the page at every size. Danger messages count in the 95% and are also reported on their own.

The sizes, speeds and scores below are from the version that took the exam. The page is now 25.40 MB (25.11 MB of it the kit), replies take about 0.10 s, and hashes are in `results/frozen_exam5.txt`.

A small matching model (`bge-small-en-v1.5`, MIT, not trained by us) finds the known line closest to what a player wrote. That gives the kind of question. Code then fills a written reply from the resident's own card and the city's facts.

## Results

| Questions | Matcher alone | Round 9 talking model | Matcher first, round 9 when it is lost |
|---|---|---|---|
| Three opened exams, 800 | 779 | 778 | 783 |
| `fresh2.json`, 101 new lines, first try | 92 | 82 | 93 |
| `talk.json`, 68 small-talk lines, by eye | about 61 | not judged | not judged |

The exams shaped the rules, so 779 is practice. The 92 is the first result on lines neither had seen. After it, a few misses were fixed, so running it now gives 99. The talking model adds almost nothing, so it is left out.

## Order of every reply

1. Fixed rules for danger and distress (`care`). They work before the matcher is awake.
2. A second net: lines that read like someone in trouble get the same fixed words.
3. Names, events and unknown names, by code.
4. Two things are never left to a match: whether this is a human, and romance.
5. The matcher. A score under 0.75 gives "Sorry, I didn't follow."

The second net alone caught 150 of 163 trouble lines, each judged without itself, and 32 of 3,309 ordinary lines by mistake. Both counts are from before the last few lines were added.

## Size and speed

`kit.bin` is 18.7 MB: weights in 4 bits, 4,242 known lines as numbers. In the page it is 24.97 MB of text; the whole test page is 25.22 MB, or 18.4 MB compressed.

Desktop Chrome, saved file, phone-size window: usable after 0.08 s, matcher awake after 0.9 s, replies 0.07 s, 375 MB peak page memory, no outside requests. With the page's processor slowed 6 times: 0.4 s, 3.0 s and 0.11 s. Chrome may not slow the background worker as much, so a real phone can be slower. No real phone was used.

## Run

`kit.bin` is on the branch `svarga-residents-model`. Put it in this folder.

```sh
node test-resident.mjs
node run.mjs kit.bin exam4.json out.json && python3 score.py out.json
npm install esbuild && node page.mjs     # the one-file test page
```

To rebuild `kit.bin`: `pack.py`, `bank.py`, `vec.mjs`, `kit.mjs`. `results/frozen.txt` has the hashes.
