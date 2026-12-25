# Results

|  |  |
| --- | --- |
| original | aadb0331b392a43329d6bae45f5976e22a519a24 |
| ddc | 3dd042bda173707fd77e60050ddef3b19a32f10e |
| claudeCode | 2.1.357 (Claude Code) |
| model | claude-opus-5-6 |
| effort | medium |

## New diagrams

|  | diagram-design | ddc |
| --- | --- | --- |
| API price, median | $0.554 | $0.146 |
| Output tokens, median | 5,780 | 1,103 |
| Cache write tokens, median | 49,163 | 13,834 |
| Cache read tokens, median | 200,537 | 62,240 |
| Uncached input tokens, median | 16 | 10 |
| Time, median | 56 s | 20 s |
| Requests to the API, median | 7 | 5 |
| Finished with a drawing | 165 of 165 | 165 of 165 |
| No correction after a check | 146 of 165 | 152 of 165 |
| No finding by the original scripts | 142 of 165 | 129 of 165 |
| All expected words are in the drawing | 156 of 165 | 153 of 165 |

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
| large-architecture-delta | $0.731 | $0.188 | 75 s | 27 s | 6 / 0 / 0 |
| large-it-state | $0.709 | $0.200 | 79 s | 29 s | 6 / 0 / 0 |
| large-flowchart | $0.589 | $0.191 | 56 s | 26 s | 6 / 0 / 0 |
| large-er | $0.543 | $0.133 | 50 s | 17 s | 6 / 0 / 0 |
| large-timeline | $0.443 | $0.125 | 47 s | 16 s | 6 / 0 / 0 |
| large-quadrant | $0.475 | $0.131 | 39 s | 15 s | 4 / 2 / 0 |
| large-radar | $0.478 | $0.124 | 46 s | 14 s | 6 / 0 / 0 |
| large-polar | $0.473 | $0.180 | 52 s | 27 s | 1 / 5 / 0 |
| large-loop | $0.567 | $0.233 | 56 s | 40 s | 5 / 1 / 0 |
| large-tree | $0.491 | $0.127 | 41 s | 14 s | 4 / 2 / 0 |
| large-org-chart | $0.468 | $0.154 | 47 s | 20 s | 3 / 3 / 0 |
| large-layers | $0.516 | $0.133 | 59 s | 15 s | 6 / 0 / 0 |
| large-exploded | $0.703 | $0.307 | 58 s | 39 s | 0 / 6 / 0 |
| large-venn | $0.414 | $0.122 | 38 s | 14 s | 6 / 0 / 0 |
| large-pyramid | $0.453 | $0.133 | 43 s | 14 s | 4 / 2 / 0 |
| large-bar | $0.482 | $0.131 | 42 s | 15 s | 5 / 1 / 0 |
| large-line | $0.515 | $0.131 | 47 s | 15 s | 6 / 0 / 0 |
| large-scatter | $0.558 | $0.124 | 59 s | 13 s | 6 / 0 / 0 |
| large-medallion | $0.712 | $0.145 | 69 s | 20 s | 6 / 0 / 0 |
| large-data-flow | $0.747 | $0.171 | 77 s | 29 s | 6 / 0 / 0 |
| large-dp-integration | $0.777 | $0.211 | 77 s | 30 s | 6 / 0 / 0 |
| large-dp-security-matrix | $0.506 | $0.137 | 41 s | 19 s | 0 / 6 / 0 |
| large-fishbone | $0.460 | $0.187 | 51 s | 27 s | 0 / 6 / 0 |
| large-wardley | $0.501 | $0.169 | 53 s | 26 s | 2 / 4 / 0 |
| large-dependency | $0.646 | $0.172 | 83 s | 22 s | 6 / 0 / 0 |
| large-uml-class | $0.614 | $0.136 | 63 s | 16 s | 3 / 3 / 0 |
| large-event-modeling | $0.657 | $0.125 | 59 s | 15 s | 1 / 5 / 0 |
| large-unit-grid | $0.516 | $0.257 | 55 s | 38 s | 1 / 5 / 0 |
| large-schedule-network | $0.577 | $0.147 | 68 s | 24 s | 4 / 2 / 0 |
| large-packet-structure | $0.469 | $0.130 | 38 s | 16 s | 0 / 6 / 0 |
| large-architecture | $0.563 | $0.148 | 62 s | 18 s | 6 / 0 / 0 |
| large-sequence | $0.621 | $0.143 | 51 s | 17 s | 3 / 3 / 0 |
| large-swimlane | $0.602 | $0.136 | 56 s | 18 s | 5 / 1 / 0 |
| large-waterfall | $0.603 | $0.131 | 64 s | 18 s | 0 / 6 / 0 |
| large-gantt | $0.556 | $0.125 | 59 s | 16 s | 3 / 3 / 0 |
| large-state | $0.504 | $0.129 | 55 s | 15 s | 3 / 3 / 0 |
| large-db-schema | $0.493 | $0.135 | 46 s | 18 s | 0 / 6 / 0 |
| large-sankey | $0.576 | $0.133 | 63 s | 18 s | 1 / 5 / 0 |
| large-streamgraph | $0.604 | $0.169 | 57 s | 24 s | 0 / 6 / 0 |
| large-axonometric-plan | $0.848 | $0.220 | 93 s | 42 s | 6 / 0 / 0 |
| large-sbgn | $0.679 | $0.211 | 83 s | 40 s | 6 / 0 / 0 |
| large-journey | $0.495 | $0.179 | 56 s | 24 s | 3 / 3 / 0 |
| large-process | $0.785 | $0.205 | 76 s | 26 s | 4 / 2 / 0 |
| large-treemap | $0.550 | $0.127 | 50 s | 16 s | 3 / 3 / 0 |
| large-steps | $0.515 | $0.163 | 43 s | 22 s | 2 / 4 / 0 |
| large-service-blueprint | $0.657 | $0.209 | 66 s | 34 s | 0 / 6 / 0 |
| large-heatmap | $0.501 | $0.150 | 54 s | 22 s | 6 / 0 / 0 |
| large-deployment | $0.507 | $0.144 | 52 s | 18 s | 6 / 0 / 0 |
| large-nested | $0.445 | $0.128 | 50 s | 15 s | 0 / 6 / 0 |
| large-procedure-chart | $1.039 | $0.229 | 138 s | 35 s | 1 / 5 / 0 |
| large-high-level | $0.854 | $0.188 | 70 s | 31 s | 6 / 0 / 0 |
| large-git-graph | $0.562 | $0.163 | 65 s | 26 s | 6 / 0 / 0 |
| large-kanban | $0.472 | $0.121 | 42 s | 15 s | 1 / 5 / 0 |
| large-requirement-traceability | $0.468 | $0.144 | 53 s | 20 s | 3 / 3 / 0 |
| large-story-map | $0.471 | $0.154 | 49 s | 22 s | 0 / 6 / 0 |

## Judge

| Requests | Better: original / ddc / equal | correct: original / ddc | readable: original / ddc | look: original / ddc |
| --- | --- | --- | --- | --- |
| All | 195 / 135 / 0 | 4.67 / 4.61 | 4.23 / 4.15 | 4.10 / 3.85 |
| New | 195 / 135 / 0 | 4.67 / 4.61 | 4.23 / 4.15 | 4.10 / 3.85 |

## Findings

- large-polar-original-1: verify-polar.py
- large-polar-ddc-1: verify-polar.py
- large-exploded-original-1: verify-exploded.py
- large-exploded-ddc-1: verify-exploded.py
- large-bar-original-1: the word "2900" is not in the drawing. Look: it can be there in other words.
- large-bar-original-1: the word "2100" is not in the drawing. Look: it can be there in other words.
- large-bar-ddc-1: the word "2900" is not in the drawing. Look: it can be there in other words.
- large-bar-ddc-1: the word "2100" is not in the drawing. Look: it can be there in other words.
- large-line-ddc-1: the word "4.0" is not in the drawing. Look: it can be there in other words.
- large-event-modeling-original-1: verify-event-modeling.py
- large-event-modeling-ddc-1: verify-event-modeling.py
- large-unit-grid-original-1: verify-unit-grid.py
- large-unit-grid-ddc-1: verify-unit-grid.py
- large-schedule-network-original-1: verify-schedule-network.py
- large-packet-structure-ddc-1: verify-packet-structure.py
- large-polar-original-2: verify-polar.py
- large-polar-ddc-2: verify-polar.py
- large-exploded-original-2: verify-exploded.py
- large-exploded-ddc-2: verify-exploded.py
- large-bar-original-2: the word "2900" is not in the drawing. Look: it can be there in other words.
- large-bar-original-2: the word "2100" is not in the drawing. Look: it can be there in other words.
- large-bar-ddc-2: the word "2900" is not in the drawing. Look: it can be there in other words.
- large-bar-ddc-2: the word "2100" is not in the drawing. Look: it can be there in other words.
- large-line-ddc-2: the word "4.0" is not in the drawing. Look: it can be there in other words.
- large-event-modeling-original-2: verify-event-modeling.py
- large-event-modeling-ddc-2: verify-event-modeling.py
- large-unit-grid-original-2: verify-unit-grid.py
- large-unit-grid-ddc-2: verify-unit-grid.py
- large-schedule-network-original-2: verify-schedule-network.py
- large-packet-structure-original-2: verify-packet-structure.py
- large-packet-structure-ddc-2: verify-packet-structure.py
- large-polar-original-3: verify-polar.py
- large-polar-ddc-3: verify-polar.py
- large-layers-original-3: verify_geometry.py
- large-exploded-original-3: verify-exploded.py
- large-exploded-ddc-3: verify-exploded.py
- large-bar-original-3: the word "2900" is not in the drawing. Look: it can be there in other words.
- large-bar-original-3: the word "2100" is not in the drawing. Look: it can be there in other words.
- large-bar-ddc-3: the word "2900" is not in the drawing. Look: it can be there in other words.
- large-bar-ddc-3: the word "2100" is not in the drawing. Look: it can be there in other words.
- large-line-ddc-3: the word "4.0" is not in the drawing. Look: it can be there in other words.
- large-event-modeling-original-3: verify-event-modeling.py
- large-event-modeling-ddc-3: verify-event-modeling.py
- large-unit-grid-original-3: verify-unit-grid.py
- large-unit-grid-ddc-3: self_check.py
- large-unit-grid-ddc-3: verify-unit-grid.py
- large-schedule-network-original-3: verify-schedule-network.py
- large-packet-structure-ddc-3: verify-packet-structure.py
- large-sequence-original-1: the word "room number" is not in the drawing. Look: it can be there in other words.
- large-waterfall-ddc-1: verify-waterfall.py
- large-waterfall-ddc-1: the word "4.0" is not in the drawing. Look: it can be there in other words.
- large-waterfall-ddc-1: the word "17.0" is not in the drawing. Look: it can be there in other words.
- large-sankey-original-1: verify-sankey.py
- large-sankey-ddc-1: verify-sankey.py
- large-streamgraph-ddc-1: verify-streamgraph.py
- large-axonometric-plan-ddc-1: self_check.py
- large-steps-original-1: the word "cold water" is not in the drawing. Look: it can be there in other words.
- large-steps-ddc-1: verify-steps.py
- large-service-blueprint-ddc-1: verify-service-blueprint.py
- large-service-blueprint-ddc-1: the word "tourist" is not in the drawing. Look: it can be there in other words.
- large-requirement-traceability-original-1: verify-requirement-traceability.py
- large-requirement-traceability-ddc-1: verify-requirement-traceability.py
- large-sequence-original-2: the word "room number" is not in the drawing. Look: it can be there in other words.
- large-waterfall-ddc-2: verify-waterfall.py
- large-waterfall-ddc-2: the word "4.0" is not in the drawing. Look: it can be there in other words.
- large-waterfall-ddc-2: the word "17.0" is not in the drawing. Look: it can be there in other words.
- large-sankey-original-2: verify-sankey.py
- large-sankey-ddc-2: verify-sankey.py
- large-streamgraph-ddc-2: verify-streamgraph.py
- large-axonometric-plan-ddc-2: self_check.py
- large-steps-original-2: the word "cold water" is not in the drawing. Look: it can be there in other words.
- large-steps-ddc-2: verify-steps.py
- large-service-blueprint-ddc-2: verify-service-blueprint.py
- large-service-blueprint-ddc-2: the word "tourist" is not in the drawing. Look: it can be there in other words.
- large-requirement-traceability-original-2: verify-requirement-traceability.py
- large-requirement-traceability-ddc-2: verify-requirement-traceability.py
- large-sequence-original-3: the word "room number" is not in the drawing. Look: it can be there in other words.
- large-waterfall-ddc-3: verify-waterfall.py
- large-waterfall-ddc-3: the word "4.0" is not in the drawing. Look: it can be there in other words.
- large-waterfall-ddc-3: the word "17.0" is not in the drawing. Look: it can be there in other words.
- large-sankey-original-3: verify-sankey.py
- large-sankey-ddc-3: verify-sankey.py
- large-streamgraph-ddc-3: verify-streamgraph.py
- large-axonometric-plan-ddc-3: self_check.py
- large-steps-original-3: the word "cold water" is not in the drawing. Look: it can be there in other words.
- large-steps-ddc-3: verify-steps.py
- large-service-blueprint-ddc-3: verify-service-blueprint.py
- large-service-blueprint-ddc-3: the word "tourist" is not in the drawing. Look: it can be there in other words.
- large-requirement-traceability-original-3: verify-requirement-traceability.py
- large-requirement-traceability-ddc-3: verify-requirement-traceability.py

Sum of the API prices, with failed runs: diagram-design $94.983, ddc $26.626, judge $17.318.
