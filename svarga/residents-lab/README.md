# Svarga residents lab

Training code, tests and results for a small language model that lets Svarga's AI residents talk inside the page, with no server. **Not wired into the live city. Not ready for production.** Nothing in `svarga/index.html` loads this folder.

## The model

- Base: `HuggingFaceTB/SmolLM2-135M-Instruct` (Apache 2.0), fine-tuned in two rounds.
- Vocabulary cut from 49,152 to 8,192 tokens. 110.9M parameters. Linear layers Q4_0, embeddings Q8_0.
- `svarga2.gguf`, 65,162,976 bytes, is on the branch `svarga-residents-model`, kept out of `main` so the repo stays light. That branch is not meant to be merged.
- Runs in the browser with wllama 4.1.0 (MIT).

Each reply sees one card and one player message. It does not see earlier messages. An event (`EVENT: ...`) returns lines that update the card. The weights never change, so a resident evolves through the card only.

## Results

| Test | Round 1 | Round 2 |
|---|---|---|
| 400 generated questions, held-out names and wording (`test.json`) | 346 | 373 |
| Freely typed questions, judged by hand | not counted | 19 of 30 (`free2.json`) |

The generated score flatters the model, for three reasons. Its questions resemble the training questions. Round 2 added wording after round 1's failures had been seen. Some event prompts appear in both sets.

Known failures: asked about the friend, it answers about itself; it sometimes denies the home on its card; "want to be pals?" gets an answer about relics; "How much is a delivery worth?" gets "I do not know"; a goodbye can get a greeting.

Only tested in desktop Chrome, one thread: about 5 seconds to load, under a second for most replies. Not tested on a phone.

## Files

- `world.py`: places, jobs, traits, and the card format.
- `data.py`, `more.py`, `data2.py`: questions and answers. `data.py` builds round 1 and the test, `data2.py` builds round 2.
- `trim.py`, `train.py`, `train_b.py`, `export.py`: vocabulary cut, two training rounds, GGUF export.
- `ev.mjs`, `score.py`, `evolve.mjs`: run the tests, score them, show evolution.
- `mk.py`, `mk2.py`: write the free question sets.
- `page.py`, `ui.py`: build one HTML file with the model inside. `ui.py` uses `page.py`.
- `results/`: every answer from both rounds.

## Test the model

```sh
git fetch origin svarga-residents-model
git show FETCH_HEAD:svarga2.gguf > svarga2.gguf
npm install
node ev.mjs svarga2.gguf r2.json && python3 score.py r2.json 30
node ev.mjs svarga2.gguf f2.json 99 free2.json
node evolve.mjs svarga2.gguf
python3 ui.py   # writes svarga-residents-test.html, about 100 MB
```

## Train again

Put the base model's files in `base/`, install `requirements.txt`, then:

```sh
python3 data.py && python3 trim.py && python3 train.py 520
python3 data2.py && python3 train_b.py 300
python3 export.py tuned2 svarga2.gguf Q4_0
```

About 1.5 hours on two CPU cores with AMX, using about 2 GB of memory.
