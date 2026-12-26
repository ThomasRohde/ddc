// Tasks for which Mermaid has no type of diagram, and a mistake that Saydraw finds in each. The error on the page comes from the program.

/** The mistake is in the example: the text `from` becomes `to`. */
export type Subject = { example: string; task: string; /** What Saydraw does with the facts. */ does: string; mistake: string; from: string; to: string };

export const SUBJECTS: Subject[] = [
  { example: 'decision-table', task: 'Do the rules cover each case?', does: 'You write the rules. Saydraw tries all the cases, and finds a case with no rule or with two.', mistake: 'Forget one rule', from: 'rule "Private" ">= 500" "No" gives "5 %"\n', to: '' },
  { example: 'schedule-network', task: 'Which delay moves the finish?', does: 'You write the work and its days. Saydraw calculates the finish, the critical path and the free time.', mistake: 'Let the first work wait for the last', from: 'docs -> test', to: 'docs -> test\ntest -> scope' },
  { example: 'network', task: 'Which host is in which network?', does: 'You write the addresses. Saydraw makes sure that each one is in its network, and is there only one time.', mistake: 'Put the database in the wrong network', from: 'on data "10.0.2.50"', to: 'on data "10.0.1.50"' },
  { example: 'waterfall', task: 'Why does the budget grow?', does: 'You write the changes and the totals. Saydraw adds them.', mistake: 'Write a total that is wrong', from: 'total "2027 budget" 286', to: 'total "2027 budget" 290' },
  { example: 'raci', task: 'Who answers for what?', does: 'You write the roles of each task. Saydraw makes sure that exactly one role is accountable.', mistake: 'Make two roles accountable', from: 'accountable buyer\n  consulted cfo', to: 'accountable buyer legal\n  consulted cfo' },
  { example: 'trace', task: 'What makes the page slow?', does: 'You write the start and the end of each operation. Saydraw finds the ones that set the time.', mistake: 'Let a part end after its parent', from: 'from 480 to 780', to: 'from 480 to 800' },
];
export const broken = (text: string, s: Subject) => text.replace(s.from, () => s.to);
