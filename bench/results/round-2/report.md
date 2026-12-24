# Results: interim round

This is ddc at commit ee1c231, after the first improvements. The original's drawings are those of the baseline, because diagram-design did not change.

The verdicts and scores for "architecture, over-limit" are not correct. Some of its pages have two drawings, and the judge saw only the first one. Without this request, the judge preferred the original 59 times and ddc 37 times.

The rows "No correction after a check" were corrected by hand for diagram-design. Its lines in runs.jsonl come from the baseline, and their field `corrections` still has the numbers of the old script. The recount uses the script of this version.

|  |  |
| --- | --- |
| original | aadb0331b392a43329d6bae45f5976e22a519a24 |
| ddc | ee1c231ecd7f18c96f76ea7204434f169cb5257c |
| claudeCode | 2.1.357 (Claude Code) |
| model | claude-opus-5-6 |
| effort | medium |

## New diagrams

|  | diagram-design | ddc |
| --- | --- | --- |
| API price, median | $0.563 | $0.129 |
| Output tokens, median | 5,679 | 976 |
| Cache write tokens, median | 51,152 | 12,256 |
| Cache read tokens, median | 187,650 | 57,440 |
| Uncached input tokens, median | 14 | 10 |
| Time, median | 55 s | 23 s |
| Requests to the API, median | 6 | 5 |
| Finished with a drawing | 36 of 36 | 36 of 36 |
| No correction after a check | 30 of 36 | 32 of 36 |
| No finding by the original scripts | 36 of 36 | 35 of 36 |
| All expected words are in the drawing | 36 of 36 | 36 of 36 |

## Changes to a diagram

|  | diagram-design | ddc |
| --- | --- | --- |
| API price, median | $0.347 | $0.187 |
| Output tokens, median | 2,504 | 1,237 |
| Cache write tokens, median | 34,431 | 18,668 |
| Cache read tokens, median | 110,709 | 77,947 |
| Uncached input tokens, median | 12 | 12 |
| Time, median | 28 s | 26 s |
| Requests to the API, median | 5 | 6 |
| Finished with a drawing | 15 of 15 | 15 of 15 |
| No correction after a check | 14 of 15 | 11 of 15 |
| No finding by the original scripts | 15 of 15 | 14 of 15 |
| All expected words are in the drawing | 15 of 15 | 15 of 15 |

## Each request

| Request | Price, original | Price, ddc | Time, original | Time, ddc | Judge: original / ddc / equal |
| --- | --- | --- | --- | --- | --- |
| architecture | $0.664 | $0.188 | 70 s | 37 s | 6 / 0 / 0 |
| architecture, add | $0.347 | $0.212 | 24 s | 28 s | 6 / 0 / 0 |
| architecture, over-limit | $0.492 | $0.309 | 54 s | 38 s | 6 / 0 / 0 |
| sequence | $0.552 | $0.124 | 56 s | 15 s | 6 / 0 / 0 |
| sequence, edit | $0.400 | $0.137 | 48 s | 18 s | 6 / 0 / 0 |
| swimlane | $0.575 | $0.122 | 56 s | 22 s | 0 / 6 / 0 |
| waterfall | $0.473 | $0.117 | 48 s | 24 s | 0 / 6 / 0 |
| waterfall, edit | $0.338 | $0.172 | 27 s | 26 s | 0 / 6 / 0 |
| gantt | $0.572 | $0.119 | 59 s | 16 s | 1 / 5 / 0 |
| state | $0.528 | $0.125 | 46 s | 20 s | 2 / 4 / 0 |
| state, edit | $0.272 | $0.231 | 25 s | 32 s | 6 / 0 / 0 |
| db-schema | $0.546 | $0.130 | 45 s | 17 s | 1 / 5 / 0 |
| sankey | $0.519 | $0.123 | 46 s | 20 s | 4 / 2 / 0 |
| streamgraph | $0.567 | $0.131 | 48 s | 24 s | 4 / 2 / 0 |
| axonometric-plan | $0.790 | $0.327 | 83 s | 71 s | 6 / 0 / 0 |
| sbgn | $0.606 | $0.160 | 65 s | 34 s | 6 / 0 / 0 |
| too-large | $0.587 | $0.147 | 70 s | 29 s | 5 / 1 / 0 |

## Judge

Better drawing, original / ddc / equal: 65 / 37 / 0

| Mean, 1 to 5 | diagram-design | ddc |
| --- | --- | --- |
| correct | 4.63 | 4.30 |
| readable | 4.14 | 4.11 |
| look | 3.95 | 3.86 |

## Findings

- architecture-over-limit-ddc-1: self_check.py
- streamgraph-ddc-1: verify-streamgraph.py

Sum of the API prices, with failed runs: diagram-design $26.332, ddc $8.633, judge $3.909.
