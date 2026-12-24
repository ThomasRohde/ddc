# Results: third test

This is ddc at commit aef764c, with 15 new requests for the same types as the second test. There is only one repeat, so it shows a direction and not an exact number. The ddc agent also loaded a chart skill that is built into Claude Code for heatmap.

|  |  |
| --- | --- |
| original | aadb0331b392a43329d6bae45f5976e22a519a24 |
| ddc | 46aa4d212165ee707f1bd75a5b578eb7af73c47a |
| claudeCode | 2.1.357 (Claude Code) |
| model | claude-opus-5-6 |
| effort | medium |

## New diagrams

|  | diagram-design | ddc |
| --- | --- | --- |
| API price, median | $0.568 | $0.155 |
| Output tokens, median | 5,948 | 1,330 |
| Cache write tokens, median | 52,003 | 14,395 |
| Cache read tokens, median | 183,513 | 74,819 |
| Uncached input tokens, median | 14 | 12 |
| Time, median | 58 s | 21 s |
| Requests to the API, median | 6 | 6 |
| Finished with a drawing | 15 of 15 | 15 of 15 |
| No correction after a check | 14 of 15 | 14 of 15 |
| No finding by the original scripts | 13 of 15 | 12 of 15 |
| All expected words are in the drawing | 15 of 15 | 15 of 15 |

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

| Request | Price, original | Price, ddc | Time, original | Time, ddc | Judge: original / ddc / equal |
| --- | --- | --- | --- | --- | --- |
| third-state | $0.543 | $0.130 | 56 s | 18 s | 2 / 0 / 0 |
| third-requirement-traceability | $0.638 | $0.143 | 66 s | 18 s | 0 / 2 / 0 |
| third-journey | $0.568 | $0.142 | 53 s | 15 s | 2 / 0 / 0 |
| third-service-blueprint | $0.503 | $0.186 | 58 s | 25 s | 0 / 2 / 0 |
| third-high-level | $1.036 | $0.178 | 114 s | 23 s | 0 / 2 / 0 |
| third-process | $0.704 | $0.175 | 69 s | 21 s | 0 / 2 / 0 |
| third-heatmap | $0.585 | $0.149 | 58 s | 14 s | 1 / 1 / 0 |
| third-sankey | $0.524 | $0.155 | 54 s | 30 s | 2 / 0 / 0 |
| third-story-map | $0.505 | $0.127 | 41 s | 17 s | 2 / 0 / 0 |
| third-deployment | $0.587 | $0.150 | 61 s | 20 s | 2 / 0 / 0 |
| third-kanban | $0.365 | $0.125 | 33 s | 16 s | 0 / 2 / 0 |
| third-treemap | $0.498 | $0.157 | 44 s | 22 s | 0 / 2 / 0 |
| third-git-graph | $0.494 | $0.174 | 57 s | 33 s | 2 / 0 / 0 |
| third-axonometric-plan | $0.920 | $0.188 | 105 s | 38 s | 2 / 0 / 0 |
| third-sequence | $0.616 | $0.213 | 59 s | 31 s | 2 / 0 / 0 |

## Judge

| Requests | Better: original / ddc / equal | correct: original / ddc | readable: original / ddc | look: original / ddc |
| --- | --- | --- | --- | --- |
| All | 17 / 13 / 0 | 4.63 / 4.60 | 4.07 / 4.17 | 3.90 / 3.93 |
| New | 17 / 13 / 0 | 4.63 / 4.60 | 4.07 / 4.17 | 3.90 / 3.93 |

## Findings

- third-requirement-traceability-original-1: verify-requirement-traceability.py
- third-requirement-traceability-ddc-1: verify-requirement-traceability.py
- third-service-blueprint-ddc-1: verify-service-blueprint.py
- third-sankey-original-1: verify-sankey.py
- third-sankey-ddc-1: verify-sankey.py

Sum of the API prices, with failed runs: diagram-design $9.087, ddc $2.394, judge $1.585.
