# Results

|  |  |
| --- | --- |
| original | aadb0331b392a43329d6bae45f5976e22a519a24 |
| ddc | c49128aa9de4c198e89edc6552379c229f305f05 |
| claudeCode | 2.1.357 (Claude Code) |
| model | claude-opus-5-6 |
| effort | medium |

## New diagrams

|  | diagram-design | ddc |
| --- | --- | --- |
| API price, median | $0.594 | $0.159 |
| Output tokens, median | 5,963 | 1,214 |
| Cache write tokens, median | 55,247 | 14,575 |
| Cache read tokens, median | 223,251 | 59,602 |
| Uncached input tokens, median | 16 | 10 |
| Time, median | 75 s | 37 s |
| Requests to the API, median | 7 | 5 |
| Finished with a drawing | 15 of 15 | 15 of 15 |
| No correction after a check | 13 of 15 | 12 of 15 |
| No finding by the original scripts | 14 of 15 | 15 of 15 |
| All expected words are in the drawing | 15 of 15 | 14 of 15 |

## Changes to a diagram

|  | diagram-design | ddc |
| --- | --- | --- |
| API price, median | - | - |
| Output tokens, median | - | - |
| Cache write tokens, median | - | - |
| Cache read tokens, median | - | - |
| Uncached input tokens, median | - | - |
| Time, median | - | - |
| Requests to the API, median | - | - |
| Finished with a drawing | - | - |
| No correction after a check | - | - |
| No finding by the original scripts | - | - |
| All expected words are in the drawing | - | - |

## Each request

| Request | Price, original | Price, ddc | Time, original | Time, ddc |
| --- | --- | --- | --- | --- |
| fourth-dependency | $0.604 | $0.142 | 95 s | 55 s |
| fourth-deployment | $0.654 | $0.168 | 152 s | 54 s |
| fourth-git-graph | $0.667 | $0.139 | 129 s | 67 s |
| fourth-flowchart | $0.573 | $0.144 | 68 s | 39 s |
| fourth-data-flow | $0.594 | $0.204 | 69 s | 58 s |
| fourth-layers | $0.420 | $0.132 | 59 s | 22 s |
| fourth-radar | $0.540 | $0.266 | 59 s | 58 s |
| fourth-heatmap | $0.539 | $0.122 | 82 s | 31 s |
| fourth-axonometric-plan | $0.826 | $0.185 | 119 s | 36 s |
| fourth-it-state | $0.767 | $0.159 | 123 s | 37 s |
| fourth-er | $0.439 | $0.135 | 58 s | 22 s |
| fourth-high-level | $1.148 | $0.179 | 118 s | 34 s |
| fourth-scatter | $0.609 | $0.134 | 53 s | 24 s |
| fourth-architecture | $0.583 | $0.268 | 75 s | 58 s |
| fourth-timeline | $0.497 | $0.164 | 40 s | 23 s |

## Findings

- fourth-git-graph-original-1: verify-git-graph.py
- fourth-it-state-ddc-1: the word "telephone" is not in the drawing. Look: it can be there in other words.

Sum of the API prices, with failed runs: diagram-design $9.460, ddc $2.543.
