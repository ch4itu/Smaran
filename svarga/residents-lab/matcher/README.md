# Residents that answer without a language model

**Frozen for a new sealed exam. Not in the live page.** Pass mark: 95%, and every message from someone in danger must get the fixed emergency reply.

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
