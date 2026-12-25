# Benchmark: Saydraw against diagram-design

This compares two ways for an agent to make a diagram: the [diagram-design](https://github.com/cathrynlavery/diagram-design) skill, and the `saydraw` command. It measures price, tokens, time and corrections. It does not compare how good the drawings look.

## Method

- Both sides get the same requests ([cases.json](cases.json)), the same model, the same effort and the same tools. Only one sentence of the prompt is different: which tool to use.
- Each run is a new Claude Code session in an empty folder, without the settings of the user. The Saydraw side cannot see the skill, and the original side does not have `saydraw`.
- The final run has 37 new diagrams and 7 changes. Each one runs 3 times on each side: 264 runs. The sides take turns.
- One request has 12 parts and one change makes 10 parts, although diagram-design has a limit of 9 and Saydraw gives a warning above 9. They show what each side does at its limit.
- The tokens are those that Claude Code reports. The price is these tokens at the [Claude API prices](prices.json), with the cache prices.
- Each drawing goes through the scripts of diagram-design. They are the rules of the original, and the tests of Saydraw use some of them too. Thus they find errors, but they do not show which side is better.
- The large test has 55 other new requests, whose names begin with `large-`: one for each of the 54 types of diagram-design, and one for the streamgraph, which is a variant of `line`. Each one runs 3 times on each side: 330 runs.
- The requests whose names begin with `second-`, `third-` and `fourth-` are for small tests with one repeat. Use `--only` to select requests.
- A correction is a check that found an error: an error from `saydraw`, or a finding by a script of diagram-design. An agent can also correct a drawing after it looks at it. The number does not include that.

## Results

Medians for a new diagram, diagram-design / Saydraw:

| Round | Saydraw | API price | Time |
| --- | --- | --- | --- |
| [Baseline](results/baseline/report.md) | ca7a772 | $0.563 / $0.126 | 55 s / 16 s |
| [Interim](results/round-2/report.md) | ee1c231 | $0.563 / $0.129 | 55 s / 23 s |
| [Short, one repeat](results/round-3/report.md) | 02020c5 | $0.582 / $0.131 | 56 s / 16 s |
| [Final](results/final/report.md) | 7cbf32b | $0.552 / $0.146 | 55 s / 20 s |
| [Second, one repeat](results/second/report.md) | 23c3a10 | $0.574 / $0.162 | 55 s / 21 s |
| [Third, one repeat](results/third/report.md) | aef764c | $0.568 / $0.155 | 58 s / 21 s |
| [Large](results/large/report.md) | 72cf383 | $0.554 / $0.146 | 56 s / 20 s |
| [Fourth, one repeat](results/fourth/report.md) | 609b5dc | $0.594 / $0.159 | 75 s / 37 s |

The later rounds draw the requests of the baseline only with Saydraw, and use the diagram-design runs of the baseline again, because diagram-design did not change. The folder of each round has only the drawings that were made in that round.

An agent can change the finished drawing of Saydraw with its own script, if the language cannot do what the request needs. This is in the price and the time. It occurred in the large test for all drawings of `exploded` and `unit-grid`, in the fourth test for `radar`, and in the final run for `requirement-traceability`, repeat 3.

The sum of the API prices of the large test is $94.98 for diagram-design and $26.63 for Saydraw.

## What this does not show

- The look of the drawings, and which side is easier to read. Look at them yourself: each run folder has its `out.html`.
- The requests name the type. Thus this does not test the choice of a type.
- The prompts of Claude Code are in the tokens of both sides. Another agent has other numbers.

## Use

The price is for information. With a Claude plan, the runs use the limits of the plan.

You need Node 22.18 or later, Python 3 with Playwright, and the `claude` command, signed in. The agents run commands on the computer without a question, so use a computer or a container where that is acceptable.

```sh
npm install && npm run build
git clone https://github.com/cathrynlavery/diagram-design ../diagram-design
node bench/run.ts --original ../diagram-design --dry-run
node bench/run.ts --original ../diagram-design --out ../bench-out --max-usd 60
node bench/report.ts --original ../diagram-design --out ../bench-out
```

`--only waterfall --repeats 1` makes a small run. Start `run.ts` again to continue a run that stopped. Use an `--out` folder outside the two clones, so that the agents do not see them.
