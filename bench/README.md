# Benchmark: ddc against diagram-design

This compares two ways for an agent to make a diagram: the [diagram-design](https://github.com/cathrynlavery/diagram-design) skill, and the `ddc` command.

## Method

- Both sides get the same requests ([cases.json](cases.json)), the same model, the same effort and the same tools. Only one sentence of the prompt is different: which tool to use.
- Each run is a new Claude Code session in an empty folder, without the settings of the user. The ddc side cannot see the skill, and the original side does not have `ddc`.
- The final run has 37 new diagrams and 7 changes. Each one runs 3 times on each side: 264 runs. The sides take turns.
- 12 of the diagrams and 5 of the changes are marked `known`: `ddc` was improved with their results. The other 25 diagrams and 2 changes were written before the last improvements, and the authors of the drawings did not see them until the final run ended. 11 of them have the types of the known requests, and 14 have other types, selected by a hash of their names.
- One request has 12 parts and one change makes 10 parts, although diagram-design has a limit of 9 and ddc gives a warning above 9. They show what each side does at its limit.
- The tokens are those that Claude Code reports. The price is these tokens at the [Claude API prices](prices.json), with the cache prices.
- Each drawing goes through the scripts of diagram-design. They are the rules of the original, and the tests of ddc use some of them too. Thus they find errors, but they do not show which side is better.
- The requests whose names begin with `second-` and `third-` are for the second and the third test. Use `--only` to select requests.
- A judge compares the two drawings of each request, and does not know which tool made them. It does not see the title. It sees all the drawings of a page. It sees each pair two times, with the sides changed over. The two sides look almost the same, because ddc uses its `editorial` style.
- A correction is a check that found an error: an error from `ddc`, or a finding by a script of diagram-design. An agent can also correct a drawing after it looks at it. The number does not include that.
- A person must also look at the drawings.

## Results

| Round | ddc | Verdicts for diagram-design / ddc |
| --- | --- | --- |
| [Baseline](results/baseline/report.md) | before the improvements | 90 / 12 |
| [Interim](results/round-2/report.md) | ee1c231 | 65 / 37 |
| [Short](results/round-3/report.md), one repeat | 02020c5 | 8 / 26 |
| [Final](results/final/report.md), known requests | 7cbf32b | 18 / 84 |
| [Final](results/final/report.md), new requests | 7cbf32b | 91 / 71 |
| [Second test](results/second/report.md), one repeat, 15 other new requests | 23c3a10 | 23 / 7 |
| [Third test](results/third/report.md), one repeat, 15 other new requests | aef764c | 17 / 13 |

In all rounds, the known requests use the diagram-design drawings of the baseline, because diagram-design did not change. The folder of each round has only the drawings that were made in that round.

## What this does not show

- The requests have 25 of the 54 types of diagram-design.
- The new requests are known now. The next version of ddc needs other new requests for a fair test.
- The requests name the type. Thus this does not test the choice of a type.
- The judge is a Claude model too.
- The prompts of Claude Code are in the tokens of both sides. Another agent has other numbers.

## Use

The price is for information. With a Claude plan, the runs use the limits of the plan.

You need Node 22.18 or later, Python 3 with Playwright, and the `claude` command, signed in. The agents run commands on the computer without a question, so use a computer or a container where that is acceptable.

```sh
npm install && npm run build
git clone https://github.com/cathrynlavery/diagram-design ../diagram-design
node bench/run.ts --original ../diagram-design --dry-run
node bench/run.ts --original ../diagram-design --out ../bench-out --max-usd 60
node bench/judge.ts --original ../diagram-design --out ../bench-out
node bench/report.ts --original ../diagram-design --out ../bench-out
```

`--only waterfall --repeats 1` makes a small run. Start `run.ts` again to continue a run that stopped. Use an `--out` folder outside the two clones, so that the agents do not see them.
