# Svarga residents models

Current: `svarga9.gguf` (round 9, not for live use), 65,162,976 bytes, SHA-256 `4f1f06cf443890e8ac9a23acfc0796c2f14efe39ab6019c6427ab4a629251fad`.

Earlier: `svarga7.gguf` (round 7), SHA-256 `1f9ad6f6a1bf78f7b539d1c4f82d0ba4a2010fdb62879571a84febc01fcdd5e7`.

Earlier: `svarga6.gguf` (round 6), SHA-256 `2833cfbb77f1dd99c293cf528459d1cd68624c26f73bba9b2fd1aa7832a37004`.

Earlier: `svarga4.gguf` (round 4), SHA-256 `69461f4c53ee26519ccc552d66dff61fff28592a02846ff15628ded4b4f1dbb5`.

Earlier: `svarga2.gguf` (round 2), 65,162,976 bytes, SHA-256 `9c9f822ed2127bbc70e61a8475e6c7216cc99a8f3d8de547e93a8d993b06c56f`.

Modified from HuggingFaceTB/SmolLM2-135M-Instruct (Apache License 2.0): vocabulary cut to 8,192 tokens, fine-tuned on Svarga data, quantized to 4 bits. Code and results are in `svarga/residents-lab` on the branch `svarga-residents-review`. Do not merge this branch.

## Matcher

`kit.bin` (18.7 MB) holds weights from `bge-small-en-v1.5` by BAAI (MIT licence), cut to 12,000 word pieces and 4 bits, and the known lines as numbers. SHA-256 `e46971eae4eb80e99a5df490568cd58ea707de3eb66b0917ebd0036254104831` (after exam 4). See `svarga/residents-lab/matcher` in PR 203.
