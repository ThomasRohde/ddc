# Results: final

This is ddc at commit 7cbf32b, plus the new requests in cases.json. For the known requests, the diagram-design drawings, prices and times are those of the baseline. Both sides of the new requests ran in turns.

The plan limit stopped 12 runs. They were made again, and runs.jsonl has both. In heatmap repeats 1 and 3, the ddc agent also loaded a chart skill that is built into Claude Code.

The rows "No correction after a check" were corrected by hand for diagram-design. Its lines in runs.jsonl for the 51 runs of the known requests come from the baseline, and their field `corrections` still has the numbers of the old script. The recount uses the script of this version. All other runs have the numbers of this script.

|  |  |
| --- | --- |
| original | aadb0331b392a43329d6bae45f5976e22a519a24 |
| ddc | 6e9ed1f5c4b278ecf14c2509dc0ea1d1bf4a5617 |
| claudeCode | 2.1.357 (Claude Code) |
| model | claude-opus-5-6 |
| effort | medium |

## New diagrams

|  | diagram-design | ddc |
| --- | --- | --- |
| API price, median | $0.552 | $0.146 |
| Output tokens, median | 5,624 | 1,126 |
| Cache write tokens, median | 50,385 | 13,822 |
| Cache read tokens, median | 212,633 | 60,075 |
| Uncached input tokens, median | 16 | 10 |
| Time, median | 55 s | 20 s |
| Requests to the API, median | 7 | 5 |
| Finished with a drawing | 111 of 111 | 111 of 111 |
| No correction after a check | 97 of 111 | 105 of 111 |
| No finding by the original scripts | 105 of 111 | 97 of 111 |
| All expected words are in the drawing | 109 of 111 | 111 of 111 |

## Changes to a diagram

|  | diagram-design | ddc |
| --- | --- | --- |
| API price, median | $0.338 | $0.192 |
| Output tokens, median | 2,504 | 1,086 |
| Cache write tokens, median | 33,179 | 19,499 |
| Cache read tokens, median | 108,602 | 74,408 |
| Uncached input tokens, median | 12 | 10 |
| Time, median | 30 s | 23 s |
| Requests to the API, median | 5 | 5 |
| Finished with a drawing | 21 of 21 | 21 of 21 |
| No correction after a check | 20 of 21 | 19 of 21 |
| No finding by the original scripts | 21 of 21 | 21 of 21 |
| All expected words are in the drawing | 21 of 21 | 21 of 21 |

## Each request

| Request | Price, original | Price, ddc | Time, original | Time, ddc | Judge: original / ddc / equal |
| --- | --- | --- | --- | --- | --- |
| architecture | $0.664 | $0.167 | 70 s | 31 s | 3 / 3 / 0 |
| architecture, add | $0.347 | $0.250 | 24 s | 33 s | 3 / 3 / 0 |
| architecture, over-limit | $0.492 | $0.154 | 54 s | 23 s | 0 / 6 / 0 |
| sequence | $0.552 | $0.124 | 56 s | 15 s | 1 / 5 / 0 |
| sequence, edit | $0.400 | $0.172 | 48 s | 16 s | 3 / 3 / 0 |
| swimlane | $0.575 | $0.130 | 56 s | 18 s | 0 / 6 / 0 |
| waterfall | $0.473 | $0.124 | 48 s | 17 s | 0 / 6 / 0 |
| waterfall, edit | $0.338 | $0.200 | 27 s | 33 s | 0 / 6 / 0 |
| gantt | $0.572 | $0.126 | 59 s | 26 s | 1 / 5 / 0 |
| state | $0.528 | $0.126 | 46 s | 22 s | 0 / 6 / 0 |
| state, edit | $0.272 | $0.189 | 25 s | 19 s | 1 / 5 / 0 |
| db-schema | $0.546 | $0.187 | 45 s | 22 s | 0 / 6 / 0 |
| sankey | $0.519 | $0.136 | 46 s | 17 s | 0 / 6 / 0 |
| streamgraph | $0.567 | $0.128 | 48 s | 18 s | 0 / 6 / 0 |
| axonometric-plan | $0.790 | $0.228 | 83 s | 48 s | 5 / 1 / 0 |
| sbgn | $0.606 | $0.139 | 65 s | 25 s | 1 / 5 / 0 |
| too-large | $0.587 | $0.185 | 70 s | 26 s | 0 / 6 / 0 |
| new-architecture | $0.500 | $0.154 | 52 s | 19 s | 0 / 6 / 0 |
| new-architecture, edit | $0.326 | $0.203 | 30 s | 19 s | 0 / 6 / 0 |
| new-sequence | $0.650 | $0.161 | 70 s | 24 s | 6 / 0 / 0 |
| new-swimlane | $0.587 | $0.131 | 57 s | 20 s | 2 / 4 / 0 |
| new-waterfall | $0.508 | $0.134 | 52 s | 15 s | 0 / 6 / 0 |
| new-gantt | $0.555 | $0.129 | 68 s | 14 s | 0 / 6 / 0 |
| new-state | $0.526 | $0.128 | 46 s | 17 s | 6 / 0 / 0 |
| new-state, edit | $0.327 | $0.205 | 36 s | 28 s | 6 / 0 / 0 |
| new-db-schema | $0.618 | $0.146 | 54 s | 19 s | 0 / 6 / 0 |
| new-sankey | $0.551 | $0.142 | 56 s | 20 s | 6 / 0 / 0 |
| new-streamgraph | $0.628 | $0.166 | 55 s | 33 s | 0 / 6 / 0 |
| new-axonometric-plan | $0.699 | $0.293 | 76 s | 46 s | 5 / 1 / 0 |
| new-sbgn | $0.695 | $0.138 | 75 s | 20 s | 0 / 6 / 0 |
| journey | $0.486 | $0.147 | 56 s | 17 s | 6 / 0 / 0 |
| process | $0.643 | $0.165 | 55 s | 22 s | 6 / 0 / 0 |
| treemap | $0.486 | $0.160 | 46 s | 20 s | 4 / 2 / 0 |
| steps | $0.526 | $0.139 | 46 s | 16 s | 1 / 5 / 0 |
| service-blueprint | $0.599 | $0.154 | 52 s | 18 s | 6 / 0 / 0 |
| heatmap | $0.480 | $0.150 | 48 s | 15 s | 6 / 0 / 0 |
| deployment | $0.626 | $0.233 | 66 s | 37 s | 4 / 2 / 0 |
| nested | $0.454 | $0.121 | 45 s | 14 s | 0 / 6 / 0 |
| procedure-chart | $0.785 | $0.219 | 65 s | 32 s | 0 / 6 / 0 |
| high-level | $0.872 | $0.171 | 84 s | 22 s | 6 / 0 / 0 |
| git-graph | $0.498 | $0.160 | 47 s | 21 s | 4 / 2 / 0 |
| kanban | $0.427 | $0.120 | 32 s | 15 s | 5 / 1 / 0 |
| requirement-traceability | $0.473 | $0.195 | 40 s | 27 s | 6 / 0 / 0 |
| story-map | $0.433 | $0.144 | 42 s | 18 s | 6 / 0 / 0 |

## Judge

| Requests | Better: original / ddc / equal | correct: original / ddc | readable: original / ddc | look: original / ddc |
| --- | --- | --- | --- | --- |
| All | 109 / 155 / 0 | 4.66 / 4.71 | 4.15 / 4.26 | 3.95 / 3.98 |
| Known during the work on ddc | 18 / 84 / 0 | 4.55 / 4.92 | 3.93 / 4.49 | 3.89 / 4.11 |
| New | 91 / 71 / 0 | 4.72 / 4.58 | 4.29 / 4.12 | 3.98 / 3.90 |

## Findings

- new-sankey-original-1: verify-sankey.py
- new-streamgraph-ddc-1: verify-streamgraph.py
- new-axonometric-plan-ddc-1: self_check.py
- steps-ddc-1: verify-steps.py
- service-blueprint-ddc-1: verify-service-blueprint.py
- requirement-traceability-original-1: verify-requirement-traceability.py
- requirement-traceability-ddc-1: verify-requirement-traceability.py
- new-sankey-original-2: verify-sankey.py
- new-streamgraph-ddc-2: verify-streamgraph.py
- steps-original-2: the word "old tube" is not in the drawing. Look: it can be there in other words.
- steps-ddc-2: verify-steps.py
- service-blueprint-ddc-2: verify-service-blueprint.py
- procedure-chart-original-2: the word "5 days" is not in the drawing. Look: it can be there in other words.
- requirement-traceability-original-2: verify-requirement-traceability.py
- requirement-traceability-ddc-2: verify-requirement-traceability.py
- axonometric-plan-ddc-3: self_check.py
- new-sankey-original-3: verify-sankey.py
- new-streamgraph-ddc-3: verify-streamgraph.py
- steps-ddc-3: verify-steps.py
- service-blueprint-ddc-3: verify-service-blueprint.py
- requirement-traceability-original-3: verify-requirement-traceability.py
- requirement-traceability-ddc-3: verify-requirement-traceability.py

Sum of the API prices, with failed runs: diagram-design $71.526, ddc $21.673, judge $13.130.
