# Results: baseline

This is ddc before the drawings were improved with these results. The ddc drawings come from commit ca7a772 on main.

The rows "No correction after a check" were corrected by hand. The script also counted things that were not corrections, such as a script that an agent printed. The field `corrections` in runs.jsonl still has the numbers of the script.

Two ddc drawings of the waterfall (repeat 2) use the `signal` style, because the agent chose it.

|  |  |
| --- | --- |
| original | aadb0331b392a43329d6bae45f5976e22a519a24 |
| ddc | 0d35a045fd7cfd86fe77cbdb4b162477e0840d7d |
| claudeCode | 2.1.357 (Claude Code) |
| model | claude-opus-5-6 |
| effort | medium |

## New diagrams

|  | diagram-design | ddc |
| --- | --- | --- |
| API price, median | $0.563 | $0.126 |
| Output tokens, median | 5,679 | 978 |
| Cache write tokens, median | 51,152 | 11,869 |
| Cache read tokens, median | 187,650 | 56,153 |
| Uncached input tokens, median | 14 | 10 |
| Time, median | 55 s | 16 s |
| Requests to the API, median | 6 | 5 |
| Finished with a drawing | 36 of 36 | 36 of 36 |
| No correction after a check | 30 of 36 | 36 of 36 |
| No finding by the original scripts | 36 of 36 | 35 of 36 |
| All expected words are in the drawing | 36 of 36 | 36 of 36 |

## Changes to a diagram

|  | diagram-design | ddc |
| --- | --- | --- |
| API price, median | $0.347 | $0.193 |
| Output tokens, median | 2,504 | 976 |
| Cache write tokens, median | 34,431 | 19,816 |
| Cache read tokens, median | 110,709 | 74,197 |
| Uncached input tokens, median | 12 | 10 |
| Time, median | 28 s | 17 s |
| Requests to the API, median | 5 | 5 |
| Finished with a drawing | 15 of 15 | 15 of 15 |
| No correction after a check | 14 of 15 | 10 of 15 |
| No finding by the original scripts | 15 of 15 | 14 of 15 |
| All expected words are in the drawing | 15 of 15 | 15 of 15 |

## Each request

| Request | Price, original | Price, ddc | Time, original | Time, ddc |
| --- | --- | --- | --- | --- |
| architecture | $0.664 | $0.139 | 70 s | 16 s |
| architecture, add | $0.347 | $0.141 | 24 s | 15 s |
| architecture, over-limit | $0.492 | $0.262 | 54 s | 37 s |
| sequence | $0.552 | $0.114 | 56 s | 14 s |
| sequence, edit | $0.400 | $0.141 | 48 s | 17 s |
| swimlane | $0.575 | $0.122 | 56 s | 17 s |
| waterfall | $0.473 | $0.117 | 48 s | 14 s |
| waterfall, edit | $0.338 | $0.231 | 27 s | 16 s |
| gantt | $0.572 | $0.115 | 59 s | 13 s |
| state | $0.528 | $0.118 | 46 s | 17 s |
| state, edit | $0.272 | $0.235 | 25 s | 31 s |
| db-schema | $0.546 | $0.155 | 45 s | 14 s |
| sankey | $0.519 | $0.123 | 46 s | 16 s |
| streamgraph | $0.567 | $0.126 | 48 s | 14 s |
| axonometric-plan | $0.790 | $0.178 | 83 s | 27 s |
| sbgn | $0.606 | $0.155 | 65 s | 18 s |
| too-large | $0.587 | $0.172 | 70 s | 27 s |

## Findings

- waterfall-ddc-2: verify-waterfall.py
- waterfall-edit-ddc-2: verify-waterfall.py

Sum of the API prices, with failed runs: diagram-design $26.332, ddc $8.040.
