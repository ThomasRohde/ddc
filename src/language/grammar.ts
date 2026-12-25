// The language as data. The checker reads this table, and REFERENCE.md is made from it.
//
// Pattern notation
//   id            a new id                 ref / refs     an id (or more) that is declared elsewhere
//   ref@a+b       the id must be kind a or b   text, num, signed, date, when (a date or a number), word
//   x?            optional                 a|b|c          one of these words
//   key:atom      a named value            [key:atom]     an optional named value
//   {a b}         optional flags
// Named values and flags can be in any order after the first values.

export type Stmt = { p: string; in?: string[] };          // `in` is the list of permitted parents; '' is the top level
/** `good`: more than this gives a warning. `max`: more than this is an error, because the drawing is then difficult to read. */
export type Limit = { of: string[]; max?: number; good?: number; min?: number; noun?: string; fix?: string };
export type Type = {
  family: string; from: string; use: string; note?: string;               // `from` is the reference file in diagram-design. It is empty if the type is not from there
  stmts: Stmt[]; link?: string; loop?: boolean; hints?: boolean;
  full?: string[];                                         // blocks that must not be empty
  links?: number | Soft; label?: number | Soft; focal?: number; limits?: Limit[];
};

/** The number that is good to read, and the largest number. */
export type Soft = [good: number, max: number];
export const soft = (x: number | Soft): { good: number; max: number } => typeof x === 'number' ? { good: x, max: x } : { good: x[0], max: x[1] };

const s = (p: string, ...parents: string[]): Stmt => ({ p, in: parents.length ? parents : [''] });
const SPLIT = 'Make an overview diagram and a detail diagram.';
const lim = (of: string, min: number | undefined, max?: number | Soft, noun?: string, fix = SPLIT): Limit => ({ of: of.split(' '), min, ...(max === undefined ? {} : soft(max)), noun, fix });
const FLOW = '[text] {async focal return}';
const nodes = (tail: string, ...parents: string[]) => ['input', 'service', 'store', 'external', 'security'].map(k => s(`${k} id text text? [icon:word] ${tail}`, ...parents));
const NODES = 'input service store external security';

const G = 'Boxes and arrows', T = 'Time and order', B = 'Blocks and boards', H = 'Hierarchy and sets', D = 'Charts', P = 'Positions and shapes';

const table = (row: string, extra: Partial<Type>): Partial<Type> => ({ stmts: [s('unit text'), s('columns texts'), s(row)], focal: 1, ...extra });

export const TYPES: Record<string, Type> = {
  // ---------------------------------------------------------------- Boxes and arrows
  architecture: { family: G, from: 'architecture', use: 'Components and their connections.', note: 'A queue or a cache is a `store`. A `managed` item is a cloud service in an `admin` area. An `endpoint` is its private address in a network. If a service reads and writes the same store, use two arrows, so that the reader sees both directions: `worker -> files "WRITE"` and `files -> worker "READ"`. If it only reads, the arrow starts at the item that acts: `worker -> queue "READ"`.',
    stmts: [s('zone text'), s('admin text', '', 'admin'), s('network id text', '', 'admin', 'network'), ...nodes('{focal optional}', '', 'zone', 'network'),
      s('managed id text text? [icon:word] {focal}', 'admin'), s('endpoint id text text? for:ref@managed {focal}', 'network')],
    link: '[text] {async focal return peering}', loop: true, hints: true, full: ['zone', 'admin'], links: [12, 24], label: [14, 22],
    limits: [lim(NODES + ' managed endpoint', 2, [9, 16], 'nodes'), lim('zone', 0, [3, 5]), lim('admin', 0, 2), lim('network', 0, 4)] },
  'architecture-delta': { family: G, from: 'architecture-delta', use: 'The same system before and after a change.', note: '`before` and `after` are the names of the two versions. An item with no flag did not change. If an arrow goes to a new place, mark the old arrow `removed` and the new arrow `added`.',
    stmts: [s('before text'), s('after text'), ...nodes('[was:text] {focal added removed moved}', '')],
    link: '[text] [was:text] {async focal return added removed}', loop: true, hints: true, links: [10, 14], label: [14, 22],
    limits: [lim(NODES, 2, [8, 10], 'nodes'), lim('before', 1, 1), lim('after', 1, 1)] },
  'it-state': { family: G, from: 'it-state', use: 'The current IT landscape and its problems.', note: 'A system with no known connection needs no arrow. Put it in its zone. `footer` is only for something that all zones use.',
    stmts: [s('zone text'), ...nodes('{focal}', 'zone'), s('footer text text? [icon:word]')], link: FLOW, full: ['zone'], links: [12, 24], label: [8, 16],
    limits: [lim('zone', 2, [4, 5]), lim(NODES, 2, 20, 'nodes'), lim('footer', 0, 3)] },
  'high-level': { family: G, from: 'high-level', use: 'A data platform from sources to users, by phase.', note: 'A `consumer` is a user or a team, on the right of the platform. A tool that reads a store and writes back to it goes in the phase of the store, with two arrows: `store -> tool "raw data"` and `tool -> store "tables"`. `platform` is the name on the frame. Give each item an icon, if there is one that fits.',
    stmts: [s('source id text text? [icon:word]'), s('platform text'), s('phase text'), s('component id text text? [icon:word] {focal}', 'phase'), s('consumer id text text? [icon:word]'), s('bar id text text? [icon:word]'), s('crosscut text text? [icon:word]')],
    link: FLOW, full: ['phase'], links: [14, 24], label: [14, 22], limits: [lim('source', 1, [4, 6]), lim('phase', 2, 6), lim('component', 2, [9, 16]), lim('consumer', 0, [4, 6]), lim('platform', 0, 1), lim('bar', 0, 1), lim('crosscut', 0, 3)] },
  'dp-integration': { family: G, from: 'dp-integration', use: 'What connects to a data platform, and with which protocol.',
    stmts: [s('source id text text? [icon:word]'), s('platform text'), s('bar id text text? [icon:word] {focal}', 'platform'), s('component id text text? [icon:word] {focal}', 'platform'), s('consumer id text text? [icon:word]'), s('footer text text? [icon:word]')],
    link: FLOW, full: ['platform'], links: 24, label: [14, 22], limits: [lim('source', 0, 6), lim('consumer', 0, 6), lim('platform', 1, 1), lim('bar component', 1, [6, 9], 'platform items'), lim('footer', 0, 3)] },
  medallion: { family: G, from: 'medallion', use: 'Data tiers, from raw data to archive.', note: 'The text of an arrow is the job that moves the data, such as `bronze -> silver "QUALITY JOB"`. `source` is where the data comes from, on the left, with an arrow to the first tier. `reader "Analysts" reads silver to gold` is a bar below the tiers that these people can read. For one tier, write it two times: `reads gold to gold`.',
    stmts: [s('source id text text?'), s('tier id text text? {focal archive}'), s('tool text', 'tier'), s('format text', 'tier'), s('writer text', 'tier'), s('example texts', 'tier'), s('reader text text? reads:ref@tier to:ref@tier'), s('path text text')],
    link: '[text] {focal async}', links: 6, label: [14, 22], focal: 2, limits: [lim('source', 0, 1), lim('tier', 3, 6), lim('reader', 0, 5), lim('path', 0, 2)] },
  deployment: { family: G, from: 'deployment', use: 'Where the software runs.', note: 'A `zone` can be in a different zone, such as a cluster in a region. `copies` is the number of equal hosts. An `artifact` is a program on the host. Give it an id if it has its own arrows, such as `artifact api "Orders API"`. Put `focal` on the program if the program is important, not its host. An arrow starts at the host or program that acts, and its text says what it does: `worker -> queue "reads jobs"`, not `queue -> worker "jobs"`.',
    stmts: [s('zone text', '', 'zone'), s('host id text text? [icon:word] [copies:num] {focal}', 'zone'), s('artifact id? text text? {focal}', 'host')], link: FLOW, loop: true, hints: true, full: ['zone'], links: [8, 16], label: [14, 22],
    limits: [lim('zone', 1, [3, 5]), lim('host', 1, [6, 10]), lim('artifact', 0, [9, 18])] },
  dependency: { family: G, from: 'dependency', use: 'What depends on what.',
    stmts: [s('package id text text? {focal}'), s('external id text text?')], link: '[text] {return focal}', loop: true, hints: true, links: [14, 28], label: [14, 22],
    limits: [lim('package external', 2, [9, 16], 'nodes')] },
  'arc-diagram': { family: G, from: 'dependency', use: 'Dependencies along one line. The order of the lines is the order on the page.',
    stmts: [s('package id text')], link: '[text] {return focal}', links: [14, 28], label: 14, focal: 1, limits: [lim('package', 3, [9, 16])] },
  flowchart: { family: G, from: 'flowchart', use: 'Steps and decisions.',
    stmts: [s('start id text'), s('step id text text? {focal}'), s('decision id text {focal}'), s('merge id'), s('end id text {focal}')], link: '[text] {focal return}', loop: true, hints: true, links: [12, 24], label: [14, 22],
    limits: [lim('start step decision end', 2, [9, 16], 'nodes'), lim('start', 1, 1), lim('end', 1)] },
  state: { family: G, from: 'state', use: 'States and the events that change them.', note: '`main` is the usual path. An end that is not usual, such as "Lost" or "Cancelled", does not go in it: the drawing puts it below its source.',
    stmts: [s('state id text text? {initial final focal}')], link: '[text] {focal return}', loop: true, hints: true, links: [12, 24], label: 28, limits: [lim('state', 2, [9, 14])] },
  swimlane: { family: G, from: 'swimlane', use: 'Who does which step.', note: 'A `decision` is a question with 2 or 3 exits, and each exit has a label, such as `check -> send "YES"`.',
    stmts: [s('lane text'), s('step id text text? {focal}', 'lane'), s('decision id text {focal}', 'lane')], link: '[text] {focal return async}', loop: true, hints: true, full: ['lane'], links: [12, 24], label: [14, 22], limits: [lim('lane', 2, [5, 6]), lim('step decision', 2, [9, 16])] },
  process: { family: G, from: 'process', use: 'Who does what, with which data and tools.', note: '`stage` lines are the columns, from left to right. `tool`, `in` and `out` show in the task with their names: the tool, and the data that the task receives and makes. A task that uses what the task before it made needs an `in`. `code` is a short name for the lane, if it has one.',
    stmts: [s('stage id text {focal}'), s('lane text [code:text]'), s('task id text text? at:ref@stage [tool:text] [in:text] [out:text] {focal}', 'lane')], link: FLOW, full: ['lane'], links: [12, 24], label: 14, focal: 3,
    limits: [lim('lane', 1, 6), lim('stage', 2, 12), lim('task', 2, [12, 18])] },
  'data-flow': { family: G, from: 'data-flow', use: 'How data moves between roles. The syntax is the same as process.', note: '`stage` lines are the columns, from left to right. `tool`, `in` and `out` show in the task with their names: the tool, and the data that the task receives and makes. A task that uses what the task before it made needs an `in`. `code` is a short name for the lane, if it has one.',
    stmts: [s('stage id text {focal}'), s('lane text [code:text]'), s('task id text text? at:ref@stage [tool:text] [in:text] [out:text] {focal}', 'lane')], link: FLOW, full: ['lane'], links: [12, 24], label: 14, focal: 3,
    limits: [lim('lane', 1, 4), lim('stage', 2, 6), lim('task', 2, [9, 16])] },
  loop: { family: G, from: 'loop', use: 'A cycle that writes to a shared centre.',
    stmts: [s('hub text text?'), s('station text text? [writes:text] {focal}')], focal: 1, limits: [lim('hub', 1, 1), lim('station', 3, [8, 9])] },
  sankey: { family: G, from: 'sankey', use: 'Where a quantity goes.', note: 'A flow can go past a stage: do not invent a node such as "No treatment". Each flow needs a quantity, and a middle node sends all that it receives, or it is an end and sends nothing. If you do not know how a quantity divides, ask. Do not invent it.',
    stmts: [s('unit text'), s('stage text'), s('node id text', 'stage')], link: 'num {focal}', full: ['stage'], links: [12, 20], focal: 2, limits: [lim('unit', 1, 1), lim('stage', 2, 5), lim('node', 3, [8, 14])] },
  er: { family: G, from: 'er', use: 'Entities and their relations.', note: 'A key field has `key`, and a field that points to an entity has `ref`. The texts in `from` and `to` are the quantities at each end, such as "1", "0..1", "N" and "1..*". Use `db-schema` if SQL types or deletes are important.',
    stmts: [s('entity id text {focal}'), s('field text {key ref}', 'entity')], link: '[text] [from:text] [to:text] {focal}', hints: true, links: [12, 20], label: 14, focal: 1, limits: [lim('entity', 2, [8, 12])] },
  'db-schema': { family: G, from: 'db-schema', use: 'Tables, columns and foreign keys.', note: 'The text of a column is its SQL type. `references books id` means the column `id` in the table `books`. `cascade` means that these rows are deleted with the row they refer to. A column name can be used again in a different table.',
    stmts: [s('schema text'), s('table id text', '', 'schema'), s('column word text [references:word,word] {key unique required cascade}', 'table'), s('more num', 'table'), s('index text', 'table')],
    full: ['table', 'schema'], limits: [lim('table', 1, [5, 8])] },
  'uml-class': { family: G, from: 'uml-class', use: 'Classes, their members and their relations.', note: 'Read an arrow as a sentence: `circle -> shape extends`, `car -> wheel owns from "1" to "4"`. `owns`: the part is deleted with the owner. `has`: the part can exist alone. `uses`: a short need. `knows`: a plain link. `from` and `to` are the quantities at each end.',
    stmts: [s('class id text {focal}'), s('abstract id text {focal}'), s('interface id text {focal}'), s('field text', 'class', 'abstract'), s('method text', 'class', 'abstract', 'interface')],
    link: 'extends|implements|owns|has|uses|knows [text] [from:text] [to:text]', hints: true, links: [8, 18], label: 14, focal: 1, limits: [lim('class abstract interface', 2, [7, 12], 'classes')] },
  sbgn: { family: G, from: 'sbgn', use: 'A biological process.', note: 'An arrow goes from a molecule to a process, or from a process to a molecule. In a cycle, mark one arrow with `return`: the one that closes the cycle. It has the same look as the other arrows. `modulates` makes a process faster, such as an enzyme: `enzyme -> reaction modulates`. `inhibits` makes it slower, such as a medicine that blocks the enzyme: `medicine -> reaction inhibits`. Do not invent a second process for this. These two can go back to an earlier process without `return`. A molecule that only modulates is drawn as a protein, and the others as small molecules. Add `protein` to other proteins.',
    stmts: [s('compartment text'), s('molecule id text text? {protein focal}', '', 'compartment'), s('process id text {focal}', '', 'compartment'), s('sink id', '', 'compartment')], link: '{return reversible modulates inhibits}', loop: true, hints: true, links: [16, 24],
    limits: [lim('compartment', 0, 1), lim('molecule', 1, [7, 12]), lim('process', 1, [6, 8]), lim('sink', 0, 2)] },
  'schedule-network': { family: G, from: 'schedule-network', use: 'Task order. The program calculates the critical path.',
    stmts: [s('unit text'), s('task id text num')], link: '', loop: true, links: [12, 24], focal: 0, limits: [lim('unit', 1, 1), lim('task', 2, [8, 14])] },
  wardley: { family: G, from: 'wardley', use: 'How visible and how mature each component is. Values are from 0 to 1.', note: '`visible 1` is near the user. `evolution 0` is new, and `evolution 1` is a common product. `to` is where the component moves.',
    stmts: [s('component id text text? visible:num evolution:num [to:num]')], link: '', links: [12, 24], focal: 0, limits: [lim('component', 2, [9, 16])] },
  'causal-loop': { family: G, from: '', use: 'Factors that change each other, in loops. The program finds which loops grow and which loops limit.', note: '`a -> b same`: if a goes up, b goes up. `opposite`: if a goes up, b goes down. `delay`: the effect comes late. A factor is a quantity that can go up or down: "Trust", not "Trust is lost". A `loop` line gives a loop its name and its factors in the order of the arrows. The program writes R (reinforcing) or B (balancing), so do not write it.',
    stmts: [s('factor id text {focal}'), s('loop text refs')], link: 'same|opposite {delay}', links: [14, 20], focal: 1, limits: [lim('factor', 2, [9, 14]), lim('loop', 1, 4)] },

  // ---------------------------------------------------------------- Time and order
  sequence: { family: T, from: 'sequence', use: 'Messages in time order.', note: 'An arrow from an item to itself is a step that it does alone, such as `door -> door "open"`. Do not draw such a step as an answer to a different item. An item is active from a call until its answer, so give each call its `return`. Only an answer is a `return`: a command, such as "show red light", is a new call, also if it goes back. A line with no indent after a block is not in the block. `else` lines have the same indent as `alt` lines.',
    stmts: [...['input', 'service', 'store', 'external', 'security'].map(k => s(`${k} id text text? [icon:word] {focal}`)), s('alt text'), s('else text'), s('opt text'), s('loop text')],
    link: 'text {async focal return}', full: ['alt', 'else', 'opt', 'loop'], links: [12, 24], label: [14, 28], limits: [lim(NODES, 2, [5, 8], 'participants')] },
  gantt: { family: T, from: 'gantt', use: 'Tasks with dates.', note: 'A `marker` is one important day. If a task decides that day, give the task an id: `task roof "Roof" 2027-03-01 to 2027-03-12` and `marker "Open" 2027-03-20 after roof`. This draws an arrow from the task to the day.',
    stmts: [s('phase text'), s('task id? text date to:date {focal}', 'phase'), s('marker text date [after:ref@task]')], full: ['phase'], focal: 1, limits: [lim('task', 1, [12, 24])] },
  timeline: { family: T, from: 'timeline', use: 'Events on a date line or a number line.', note: 'Write each date as exactly as you know it: a day `2027-01-15`, a month `2027-01` or a year `2027`. Do not invent a day. `unit` is only for numbers that are not years, such as `unit "km"`.',
    stmts: [s('unit text'), s('event text when [note:text] {focal}'), s('span text when to:when'), s('break when to:when')], focal: 1, limits: [lim('event', 2, [9, 14]), lim('span', 0, [8, 12]), lim('break', 0, 2)] },
  'route-strip': { family: T, from: 'timeline', use: 'Places along a road, pipe or cable, to scale.',
    stmts: [s('unit text'), s('site text at:num as:terminal|station|junction|enclosure|chamber|support [basis:measured|surveyed|estimated] {focal}'), s('drop text at:num [basis:measured|surveyed|estimated]'), s('span num to:num as:buried|duct|aerial|surface|indoor|subsea [basis:measured|surveyed|estimated]'), s('break num to:num')], focal: 1,
    limits: [lim('unit', 1, 1), lim('site', 2, [9, 14]), lim('span', 1, 8), lim('drop', 0, 6), lim('break', 0, 2)] },
  steps: { family: T, from: 'steps', use: 'A short method with numbered steps.', stmts: [s('step text text? [icon:word] {focal}')], focal: 1, limits: [lim('step', 3, [7, 10])] },
  'git-graph': { family: T, from: 'git-graph', use: 'Branches, commits and merges, in time order.', note: '`from` needs the id of a commit or a merge, not of a branch. The order of the lines is the order in time. A merge goes on the receiving branch.',
    stmts: [s('branch id text [from:ref@commit+merge]'), s('commit id text? on:ref@branch [tag:text] {focal}'), s('merge id text? on:ref@branch from:ref@commit+merge [tag:text] {focal}')], limits: [lim('branch', 2, [5, 7]), lim('commit merge', 4, [16, 20], 'commits')] },
  'procedure-chart': { family: T, from: 'procedure-chart', use: 'What happens to each document in an office procedure.', note: '`by` is the role of the person who does the step. The document moves only when there is a `move` line. `copy a to b` writes data from one document in another.',
    stmts: [s('office id text'), s('document id text [copies:num] [source:text] [final:text]'), s('step text by:text [time:text] {focal}'),
      s('create ref@document at:ref@office', 'step'), s('move ref@document to:ref@office', 'step'), ...['handle', 'inspect', 'delay', 'file', 'destroy'].map(k => s(`${k} ref@document text?`, 'step')), s('copy ref@document to:ref@document', 'step')],
    limits: [lim('office', 1, 4), lim('document', 1, 3), lim('step', 2, 12), lim('move', 0, 6), lim('create move handle inspect delay file destroy copy', 1, 24, 'activities')] },
  'event-modeling': { family: T, from: 'event-modeling', use: 'Commands, events and views, by stage.',
    stmts: [s('stage text'), s('command text {focal}', 'stage'), s('event text {focal}', 'stage'), s('view text {focal}', 'stage')], full: ['stage'], limits: [lim('stage', 2, [6, 8])] },

  // ---------------------------------------------------------------- Blocks and boards
  kanban: { family: B, from: 'kanban', use: 'Work by state.', note: '`limit` is the largest permitted number of cards. The second text of a card is its number, its owner or a reason. `more 9` means nine more cards that are not shown.', stmts: [s('column text [limit:num]'), s('card text text? {blocked waiting done}', 'column'), s('more num', 'column')], focal: 0, limits: [lim('column', 2, [5, 6]), lim('card', 1, [12, 24])] },
  journey: { family: B, from: 'journey', use: 'What a person does and feels.', note: '`feeling` is the height of the curve: `high` is happy, `good` is satisfied, `poor` is a little annoyed, and `low` is very unhappy. `mood` is the word at that point, such as `feeling poor mood "A little annoyed"`. `pain` names the problem, and `need` says what must change, such as `need "Show the price first"`.',
    stmts: [s('persona text'), s('stage text feeling:high|good|neutral|poor|low [mood:text]'), s('action text', 'stage'), s('touchpoint text', 'stage'), s('note text', 'stage'), s('pain text', 'stage'), s('need text', 'stage')], full: ['stage'], focal: 0, limits: [lim('persona', 1, 1), lim('stage', 3, [6, 8]), lim('pain', 0, 2), lim('need', 0, 3)] },
  'service-blueprint': { family: B, from: 'service-blueprint', use: 'What the customer sees, and what is behind it.', note: 'A stage needs only the lines that it has: an empty cell shows as a dash. `frontstage`: what the customer sees from us. `backstage`: our hidden work. `support`: other systems or teams that help. `evidence`: things the customer gets, such as an email. Use the second text for a time or a system. If a stage has only one line, put it in the stage before or after it. Leave out `evidence` if only one stage has it.',
    stmts: [s('stage text'), ...['evidence', 'customer', 'frontstage', 'backstage', 'support'].map(k => s(`${k} text text? {focal}`, 'stage'))], full: ['stage'], focal: 1, limits: [lim('stage', 4, [6, 7])] },
  'story-map': { family: B, from: 'story-map', use: 'User stories by activity and release.',
    stmts: [s('release id text'), s('activity text'), s('step text', 'activity'), s('story text text? in:ref@release {risk}', 'activity')], full: ['activity'], focal: 0, limits: [lim('release', 1, 3), lim('activity', 1, [5, 7]), lim('story', 1, [12, 24])] },
  'requirement-traceability': { family: B, from: 'requirement-traceability', use: 'Requirements, their design and their tests. A missing link shows as a gap.', note: 'Leave out `satisfied` or `verified` if there is none: the empty place becomes a red "gap" by itself, so `focal` is not necessary for it. `source` is where the requirement comes from. Leave it out if you do not know it.',
    stmts: [s('requirement text text [source:text] [citation:text] {focal}'), s('satisfied text text', 'requirement'), s('verified text text', 'requirement')], focal: 1, limits: [lim('requirement', 1, [6, 10])] },
  'dp-security-matrix': { family: B, from: 'dp-security-matrix', use: 'Which role has which access.', note: 'Each component needs one line for each role. `rw` is read and write. The second text replaces the usual word in the cell.',
    stmts: [s('role id text text?'), s('component text text?'), s('access ref@role full|rw|read|none text? {focal}', 'component')], full: ['component'], focal: 1, limits: [lim('role', 2, [6, 8]), lim('component', 2, [12, 20])] },
  layers: { family: B, from: 'layers', use: 'Layers from top to bottom.', stmts: [s('axis text'), s('layer text text? [tag:text] {focal}')], focal: 1, limits: [lim('layer', 3, [6, 9]), lim('axis', 0, 1)] },
  fishbone: { family: B, from: 'fishbone', use: 'The causes of one effect.', stmts: [s('effect text'), s('category text {focal}'), s('cause text {focal}', 'category')], full: ['category'], focal: 1, limits: [lim('effect', 1, 1), lim('category', 2, [6, 8])] },
  'packet-structure': { family: B, from: 'packet-structure', use: 'The bit fields of a header.', note: '`bits` is the width of one row, not the total length. A 32-bit header with one more 32-bit field has `bits 32` and two rows. Write the fields in order. They must fill each row. `source` tells where the format comes from. Leave it out if you do not know it.', stmts: [s('bits num'), s('source text'), s('field text num {focal}')], focal: 1, limits: [lim('bits', 1, 1), lim('source', 0, 1), lim('field', 1, [9, 20])] },
  raci: { family: B, from: '', use: 'Who does each task, who answers for it, who gives advice and who is told.', note: '`responsible`: does the work. `accountable`: answers for the result, exactly one role for each task. `consulted`: gives advice before. `informed`: is told after. The same role can be `responsible` and `accountable`.',
    stmts: [s('role id text text?'), s('task text {focal}'), ...['responsible', 'accountable', 'consulted', 'informed'].map(k => s(`${k} refs`, 'task'))], full: ['task'], focal: 1, limits: [lim('role', 2, [7, 8]), lim('task', 2, [12, 20])] },
  comparison: { family: B, from: '', use: 'Options, compared on some criteria. The marks are from 0 to 4 quarters.', note: 'Each criterion has one number for each option, in the order of the `option` lines. 4 is always good for the reader, so write "Low cost" and not "Cost". Put `focal` on the option that you choose.',
    stmts: [s('option text text? {focal}'), s('criterion text text? nums')], focal: 1, limits: [lim('option', 2, 6), lim('criterion', 2, [10, 16], 'criteria')] },

  // ---------------------------------------------------------------- Hierarchy and sets
  tree: { family: H, from: 'tree', use: 'A hierarchy. The indent shows the parent.', stmts: [s('node text text? {focal}', '', 'node')], focal: 1, limits: [lim('node', 2)] },
  'org-chart': { family: H, from: 'org-chart', use: 'Who is responsible for what.', note: '`gap` is a responsibility that nobody has. Teams and people can be below a team or a person.', stmts: ['team', 'person', 'gap', 'gate'].map(k => s(`${k} text text? [scope:text] {focal}`, '', 'team', 'person')).concat(s('note text')), focal: 1, limits: [lim('team person gap gate', 2, [12, 24], 'nodes'), lim('note', 0, 2)] },
  nested: { family: H, from: 'nested', use: 'One thing in another thing.', stmts: [s('level text text? {focal}', '', 'level')], focal: 1, limits: [lim('level', 2)] },
  venn: { family: H, from: 'venn', use: 'What two or three sets have in common.', stmts: [s('set id text text? [size:num]'), s('overlap refs text {focal}')], focal: 1, limits: [lim('set', 2, 3)] },
  pyramid: { family: H, from: 'pyramid', use: 'Levels, with the most important at the top.', stmts: [s('axis text'), s('layer text text? {focal}')], focal: 1, limits: [lim('layer', 3, [6, 8])] },
  funnel: { family: H, from: 'pyramid', use: 'How many are left after each stage.', stmts: [s('unit text'), s('stage text num {focal}')], focal: 1, limits: [lim('unit', 1, 1), lim('stage', 3, [6, 9])] },
  'capability-map': { family: H, from: '', use: 'What an organisation must be able to do, in groups. All capabilities have the same size.', note: 'A capability is a thing, not a task: "Credit scoring", not "Score the credit". `scale "Maturity" 5` gives each capability a level from 0 to 5. Leave out `level` if you do not know it.',
    stmts: [s('scale text num'), s('group text {focal}', '', 'group'), s('capability text [level:num] {focal}', '', 'group')], full: ['group'], limits: [lim('scale', 0, 1), lim('capability', 3, 60, 'capabilities')] },
  mindmap: { family: H, from: '', use: 'Ideas around one subject.', note: 'The order of the branches is clockwise from the top right. Write one to three words for each branch.',
    stmts: [s('centre text'), s('branch text {focal}', '', 'branch')], focal: 1, limits: [lim('centre', 1, 1), lim('branch', 3, 40, 'branches')] },
  'decision-tree': { family: H, from: '', use: 'Options with uncertain results. The program calculates the expected values and marks the best option.', note: '`p` is the probability, from 0 to 1, and `value` is the result in the unit. Write a loss as a negative number. `cost` is what the option costs in each case, and the program subtracts it. The values are facts: do not invent them.',
    stmts: [s('unit text'), s('decision text'), s('option text [cost:num]', 'decision'), s('outcome text p:num value:num', 'option')], full: ['decision', 'option'], focal: 0, limits: [lim('unit', 1, 1), lim('decision', 1, 1), lim('option', 2, 5), lim('outcome', 2, 15)] },

  // ---------------------------------------------------------------- Charts
  bar: { family: D, from: 'bar', use: 'One value, or two values, for each category.', ...table('bar text nums {focal}', { limits: [lim('unit', 1, 1), lim('bar', 2, [8, 12])] }) } as Type,
  'stacked-bar': { family: D, from: 'bar', use: 'A total and its parts, for each category.', ...table('bar text nums', { limits: [lim('unit', 1, 1), lim('columns', 1, 1), lim('bar', 2, [8, 14])] }), focal: 0 } as Type,
  dumbbell: { family: D, from: 'bar', use: 'The distance between two values.', ...table('row text nums', { limits: [lim('unit', 1, 1), lim('columns', 1, 1), lim('row', 4, [8, 16])] }), focal: 0 } as Type,
  waterfall: { family: D, from: 'waterfall', use: 'How a start total becomes an end total.',
    stmts: [s('unit text'), s('total text num'), s('subtotal text num'), s('change text signed {focal}')], focal: 1, limits: [lim('unit', 1, 1), lim('total subtotal change', 3, [8, 14], 'bars', 'Put the small changes in one "Other" bar.'), lim('subtotal', 0, [1, 3])] },
  line: { family: D, from: 'line', use: 'A trend.', ...table('series text nums {focal}', { limits: [lim('unit', 1, 1), lim('columns', 1, 1), lim('series', 1, 5)] }) } as Type,
  slopegraph: { family: D, from: 'line', use: 'The change between two states.', ...table('series text nums {focal}', { limits: [lim('unit', 1, 1), lim('columns', 1, 1), lim('series', 4, [10, 14])] }) } as Type,
  ridgeline: { family: D, from: 'line', use: 'One distribution for each series.', ...table('series text nums {focal}', { limits: [lim('unit', 1, 1), lim('columns', 1, 1), lim('series', 3, 12)] }) } as Type,
  streamgraph: { family: D, from: 'line', use: 'A total and its parts, over many periods.', ...table('series text nums {focal}', { limits: [lim('unit', 1, 1), lim('columns', 1, 1), lim('series', 2, 6)] }) } as Type,
  bump: { family: D, from: 'line', use: 'Changes of rank.', note: 'The numbers are ranks. 1 is the first place. In each column, use each rank one time.', stmts: [s('columns texts'), s('series text nums {focal}')], focal: 1, limits: [lim('columns', 1, 1), lim('series', 3, [8, 12])] },
  heatmap: { family: D, from: 'heatmap', use: 'A value for each row and column.', note: '`focal "Tue"` at the end of a row marks one cell: this row, in the column "Tue". A reason can follow: `focal "Tue" "The new release"`.', stmts: [s('unit text'), s('columns texts'), s('row text nums [focal:text]')], focal: 0, limits: [lim('unit', 1, 1), lim('columns', 1, 1), lim('row', 2, [7, 14])] },
  scatter: { family: D, from: 'scatter', use: 'Two values for each item.', stmts: [s('x text'), s('y text'), s('point text x:num y:num {focal}')], focal: 1, limits: [lim('x', 1, 1), lim('y', 1, 1), lim('point', 3, [30, 45])] },
  bubble: { family: D, from: 'scatter', use: 'Three values for each item.', stmts: [s('x text'), s('y text'), s('size text'), s('point text x:num y:num size:num {focal}')], focal: 1, limits: [lim('x', 1, 1), lim('y', 1, 1), lim('size', 1, 1), lim('point', 3, [15, 20])] },
  beeswarm: { family: D, from: 'scatter', use: 'One dot for each measured value.', stmts: [s('unit text'), s('values nums'), s('point text num {focal}')], focal: 1, limits: [lim('unit', 1, 1), lim('point', 0, 6)] },
  'box-plot': { family: D, from: 'scatter', use: 'The spread of some groups.', stmts: [s('unit text'), s('box text low:num q1:num median:num q3:num high:num {focal}'), s('outliers nums', 'box')], focal: 1, limits: [lim('unit', 1, 1), lim('box', 2, [8, 14])] },
  treemap: { family: D, from: 'treemap', use: 'The parts of a total, by area.', stmts: [s('unit text'), s('part text num {focal}')], focal: 1, limits: [lim('unit', 1, 1), lim('part', 3, [8, 10], undefined, 'Put the small parts in one "Other" part.')] },
  marimekko: { family: D, from: 'treemap', use: 'A total that is divided in two ways.', note: '`focal "macOS"` at the end of a group marks one cell: this group, in the column "macOS". A reason can follow: `focal "macOS" "Slow builds"`.', ...table('group text nums [focal:text]', { limits: [lim('unit', 1, 1), lim('columns', 1, 1), lim('group', 3, 8)] }), focal: 0 } as Type,
  radar: { family: D, from: 'radar', use: 'Items with a score for each criterion.', stmts: [s('scale num'), s('columns texts'), s('series text nums {focal}')], focal: 1, limits: [lim('scale', 1, 1), lim('columns', 1, 1), lim('series', 1, 5)] },
  polar: { family: D, from: 'polar', use: 'One value for each category of a cycle.', stmts: [s('unit text'), s('scale num'), s('ray text num {focal}')], focal: 1, limits: [lim('unit', 1, 1), lim('scale', 1, 1), lim('ray', 4, [8, 12])] },
  'unit-grid': { family: D, from: 'unit-grid', use: 'A count out of 100.', note: '`part` is a part of the filled squares, such as `filled 37 "Have a bicycle"` and `part 9 "Also have a car" focal`. `focal 3` on the `filled` line marks one square, number 3.', stmts: [s('unit text'), s('filled num text [focal:num]'), s('part num text {focal}')], focal: 1, limits: [lim('unit', 1, 1), lim('filled', 1, 1), lim('part', 0, 1)] },

  // ---------------------------------------------------------------- Positions and shapes
  quadrant: { family: P, from: 'quadrant', use: 'Items on two axes. Values are from 0 to 1.', note: 'The first text of `x` is the left end, and the second is the right end. The first text of `y` is the bottom, and the second is the top. 0 is left or bottom, and 1 is right or top.', stmts: [s('x text text'), s('y text text'), s('item text x:num y:num {focal}')], focal: 1, limits: [lim('x', 1, 1), lim('y', 1, 1), lim('item', 2, [12, 18])] },
  scenarios: { family: P, from: 'quadrant', use: 'Four possible futures on two axes.', note: 'The first text of `x` is the left end, and the second is the right end. The first text of `y` is the bottom, and the second is the top.', stmts: [s('x text text'), s('y text text'), s('scenario top-left|top-right|bottom-left|bottom-right text text? {focal}')], focal: 1, limits: [lim('x', 1, 1), lim('y', 1, 1), lim('scenario', 4, 4)] },
  exploded: { family: P, from: 'exploded', use: 'The parts of one object, from bottom to top. Sizes are width, depth and height.',
    stmts: [s('part text text? size:num,num,num [level:num] [corner:num] {round focal}'), s('detail text size:num,num,num at:num,num {round}', 'part')], focal: 1, limits: [lim('part', 2, [5, 7])] },
  'axonometric-plan': { family: P, from: 'axonometric-plan', use: 'A floor or a site. The positions are real positions, not layout.', note: '`at` is the back-left corner of the item, and `size` is its width and depth. All numbers use the same unit. Leave out a `height` that you do not know. A `rack` is a shelf or a cabinet with boards, and a `box` is any other furniture.',
    stmts: [s('unit text'), s('plate num num'), s('room text text? at:num,num size:num,num {focal}'), s('building text text? at:num,num size:num,num [height:num] {focal}'), s('box text? at:num,num size:num,num [height:num]', '', 'room'), s('rack text? at:num,num size:num,num [height:num]', '', 'room'), s('wall at:num,num to:num,num'), s('road at:num,num to:num,num'), s('tree at:num,num')],
    focal: 1, limits: [lim('plate', 1, 1), lim('room building', 1, 8, 'rooms or buildings'), lim('box rack building', 0, 40, 'boxes')] },
};
