# Results: short round

This is ddc at commit 02020c5, after the second improvements. It has only repeat 1 of each request. The original's drawings are those of the baseline, because diagram-design did not change.

In one ddc run (too-large), the script counted a warning as a correction, although the agent did not change its text.

The rows "No correction after a check" were corrected by hand for diagram-design. Its lines in runs.jsonl come from the baseline, and their field `corrections` still has the numbers of the old script. The recount uses the script of this version.

|  |  |
| --- | --- |
| original | aadb0331b392a43329d6bae45f5976e22a519a24 |
| ddc | 02020c5903425ddf1a81fcc1fde3a2b72c06514f |
| claudeCode | 2.1.357 (Claude Code) |
| model | claude-opus-5-6 |
| effort | medium |

## New diagrams

|  | diagram-design | ddc |
| --- | --- | --- |
| API price, median | $0.582 | $0.131 |
| Output tokens, median | 6,156 | 928 |
| Cache write tokens, median | 52,941 | 12,678 |
| Cache read tokens, median | 222,918 | 57,125 |
| Uncached input tokens, median | 16 | 10 |
| Time, median | 56 s | 16 s |
| Requests to the API, median | 7 | 5 |
| Finished with a drawing | 12 of 12 | 12 of 12 |
| No correction after a check | 10 of 12 | 10 of 12 |
| No finding by the original scripts | 12 of 12 | 11 of 12 |
| All expected words are in the drawing | 12 of 12 | 12 of 12 |

## Changes to a diagram

|  | diagram-design | ddc |
| --- | --- | --- |
| API price, median | $0.338 | $0.166 |
| Output tokens, median | 2,555 | 964 |
| Cache write tokens, median | 33,179 | 16,526 |
| Cache read tokens, median | 108,602 | 79,545 |
| Uncached input tokens, median | 12 | 10 |
| Time, median | 28 s | 19 s |
| Requests to the API, median | 5 | 5 |
| Finished with a drawing | 5 of 5 | 5 of 5 |
| No correction after a check | 5 of 5 | 4 of 5 |
| No finding by the original scripts | 5 of 5 | 5 of 5 |
| All expected words are in the drawing | 5 of 5 | 5 of 5 |

## Each request

| Request | Price, original | Price, ddc | Time, original | Time, ddc | Judge: original / ddc / equal |
| --- | --- | --- | --- | --- | --- |
| architecture | $0.680 | $0.171 | 77 s | 24 s | 1 / 1 / 0 |
| architecture, add | $0.281 | $0.129 | 24 s | 21 s | 0 / 2 / 0 |
| architecture, over-limit | $0.533 | $0.150 | 55 s | 19 s | 0 / 2 / 0 |
| sequence | $0.658 | $0.126 | 62 s | 13 s | 0 / 2 / 0 |
| sequence, edit | $0.393 | $0.166 | 50 s | 15 s | 1 / 1 / 0 |
| swimlane | $0.592 | $0.131 | 56 s | 16 s | 0 / 2 / 0 |
| waterfall | $0.473 | $0.131 | 48 s | 14 s | 0 / 2 / 0 |
| waterfall, edit | $0.338 | $0.238 | 28 s | 15 s | 0 / 2 / 0 |
| gantt | $0.572 | $0.127 | 59 s | 15 s | 0 / 2 / 0 |
| state | $0.528 | $0.126 | 46 s | 15 s | 0 / 2 / 0 |
| state, edit | $0.272 | $0.177 | 22 s | 26 s | 2 / 0 / 0 |
| db-schema | $0.551 | $0.186 | 48 s | 20 s | 0 / 2 / 0 |
| sankey | $0.519 | $0.128 | 46 s | 15 s | 0 / 2 / 0 |
| streamgraph | $0.560 | $0.124 | 48 s | 15 s | 0 / 2 / 0 |
| axonometric-plan | $0.809 | $0.289 | 83 s | 46 s | 2 / 0 / 0 |
| sbgn | $0.606 | $0.136 | 56 s | 17 s | 2 / 0 / 0 |
| too-large | $0.662 | $0.190 | 79 s | 28 s | 0 / 2 / 0 |

## Judge

Better drawing, original / ddc / equal: 8 / 26 / 0

| Mean, 1 to 5 | diagram-design | ddc |
| --- | --- | --- |
| correct | 4.53 | 4.88 |
| readable | 3.94 | 4.32 |
| look | 3.97 | 4.03 |

## Findings

- axonometric-plan-ddc-1: self_check.py

Sum of the API prices, with failed runs: diagram-design $9.026, ddc $2.726, judge $1.842.
