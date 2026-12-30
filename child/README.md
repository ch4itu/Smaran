# The child: a small general model

Qwen3 0.6B (Apache 2.0, see QWEN-LICENSE; changed by us: English word list only, further trained). It speaks plain English, uses the notebook it is given, and says "I don't know" far more often than the original.

- `slim.py` cuts the word list to English: 151,936 to 95,594 pieces. A harder cut (38,545) broke rarer plurals.
- `lessons1.py`, `lessons2.py` write 3,803 lessons. Short reading passages come from SQuAD 2.0 (CC BY-SA 4.0).
- `tr.py` trains a small add-on (LoRA, 475 steps, 96 minutes on two processor cores). At full strength it recites its lessons, so `blend.py` puts them in at 0.25.
- The file: join the parts, `cat child-Q4_K_M.gguf.part* > child.gguf` (322 MB).

Exam of 200 questions, written blind by a separate agent, right answers: the strength and the size were chosen on this exam, so a new blind one has to confirm it.

| | everyday 40 | notebook 60 | told in the talk 20 | unknown 50 |
|---|---|---|---|---|
| Qwen3 0.6B | 29 | 49 | 17 | 6 |
| Child, Q4_K_M | 30 | 56 | 17 | 34 |

Not good yet: replies in character (30 items, read by hand, not scored). Not tried on a phone.
