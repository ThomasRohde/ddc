# Results: second test

This is ddc at commit 23c3a10, with 15 new requests for the types that lost in the final run. There is only one repeat, so it shows a direction and not an exact number.

|  |  |
| --- | --- |
| original | aadb0331b392a43329d6bae45f5976e22a519a24 |
| ddc | 00af0741e24cf89d572f2b04627fbca05a299b6e |
| claudeCode | 2.1.357 (Claude Code) |
| model | claude-opus-5-6 |
| effort | medium |

## New diagrams

|  | diagram-design | ddc |
| --- | --- | --- |
| API price, median | $0.574 | $0.162 |
| Output tokens, median | 5,792 | 1,369 |
| Cache write tokens, median | 52,085 | 14,828 |
| Cache read tokens, median | 208,672 | 77,692 |
| Uncached input tokens, median | 16 | 12 |
| Time, median | 55 s | 21 s |
| Requests to the API, median | 7 | 6 |
| Finished with a drawing | 15 of 15 | 15 of 15 |
| No correction after a check | 13 of 15 | 13 of 15 |
| No finding by the original scripts | 12 of 15 | 13 of 15 |
| All expected words are in the drawing | 14 of 15 | 14 of 15 |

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
| second-state | $0.524 | $0.127 | 49 s | 15 s | 2 / 0 / 0 |
| second-requirement-traceability | $0.574 | $0.176 | 55 s | 22 s | 1 / 1 / 0 |
| second-journey | $0.535 | $0.128 | 42 s | 15 s | 0 / 2 / 0 |
| second-service-blueprint | $0.609 | $0.171 | 65 s | 22 s | 2 / 0 / 0 |
| second-high-level | $0.788 | $0.166 | 73 s | 20 s | 2 / 0 / 0 |
| second-process | $0.639 | $0.191 | 61 s | 24 s | 2 / 0 / 0 |
| second-heatmap | $0.541 | $0.125 | 65 s | 14 s | 2 / 0 / 0 |
| second-sankey | $0.482 | $0.170 | 51 s | 30 s | 2 / 0 / 0 |
| second-story-map | $0.492 | $0.159 | 47 s | 21 s | 0 / 2 / 0 |
| second-deployment | $0.605 | $0.152 | 53 s | 18 s | 2 / 0 / 0 |
| second-kanban | $0.447 | $0.113 | 36 s | 14 s | 0 / 2 / 0 |
| second-treemap | $0.568 | $0.138 | 51 s | 13 s | 2 / 0 / 0 |
| second-git-graph | $0.612 | $0.184 | 72 s | 25 s | 2 / 0 / 0 |
| second-axonometric-plan | $0.791 | $0.182 | 84 s | 22 s | 2 / 0 / 0 |
| second-sequence | $0.615 | $0.162 | 62 s | 25 s | 2 / 0 / 0 |

## Judge

| Requests | Better: original / ddc / equal | correct: original / ddc | readable: original / ddc | look: original / ddc |
| --- | --- | --- | --- | --- |
| All | 23 / 7 / 0 | 4.77 / 4.53 | 4.30 / 4.17 | 4.00 / 3.77 |
| New | 23 / 7 / 0 | 4.77 / 4.53 | 4.30 / 4.17 | 4.00 / 3.77 |

## Findings

- second-requirement-traceability-original-1: verify-requirement-traceability.py
- second-requirement-traceability-ddc-1: verify-requirement-traceability.py
- second-journey-original-1: the word "two weeks" is not in the drawing. Look: it can be there in other words.
- second-journey-ddc-1: the word "two weeks" is not in the drawing. Look: it can be there in other words.
- second-service-blueprint-ddc-1: verify-service-blueprint.py
- second-sankey-original-1: verify-sankey.py
- second-git-graph-original-1: verify-git-graph.py

Sum of the API prices, with failed runs: diagram-design $8.823, ddc $2.347, judge $1.510.
