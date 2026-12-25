# Help with Saydraw

Thank you for your help. You do not need to write code: a text that gives a bad drawing is very useful.

## Report a fault

Use the [form](https://github.com/ThomasRohde/saydraw/issues/new/choose). Put the text of the diagram in it. The same text gives the same drawing for us, so we can see what you see. Remove secret names first.

## Propose a diagram type

Tell us in the form which question of a reader the diagram answers, and link to an example. A new type must be known to many people, and no type that exists can answer the question.

## Change the code

You need Node 22.18 or later, and Python 3 for some tests.

```sh
npm install
node src/cli.ts examples/architecture.dd -o a.svg    # runs the program without a build
npm run typecheck
npm test
```

1. [CLAUDE.md](CLAUDE.md) tells you how the code is divided, and has the steps to add a type.
2. For a small fault, open a pull request. For a larger change, open an issue first.
3. Put a test with each correction. The easiest one is a text in `test`.
4. If you change a drawing, run `npm run gallery`, look at the result, and commit it.
5. If `test/promise.test.ts` fails, the change breaks a file of a user. Change the code, not the test. See [What stays the same](docs/PROMISE.md).

The program has no run-time dependencies, and it uses no random numbers, no date and no measured text. Please keep it so.

By sending a change, you agree to the MIT license of this project.
