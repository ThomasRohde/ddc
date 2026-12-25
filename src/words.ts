// The words that the program itself writes in a drawing. A style can change them, for example to a different language.
// A word in braces is a place for a number or a name.
import type { Style } from './style.ts';

export const WORDS = [
  // Parts of all types
  'Legend', 'Most important', 'Data', 'Service', 'User or client', 'External system', 'External', 'Security', 'Cloud service', 'Private endpoint', 'Optional', 'Call', 'Request', 'Reply', 'Return', 'Event', 'By hand', 'Uses', 'Note', 'Problem', 'Users', 'Tool', 'Process', 'Person', 'Total', 'Total {number}', 'Total: {amount}', '{part} of {whole}',
  // Dates
  '{day} {month}', 'Q{number}', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Weeks from Monday', 'Not shown', '{distance} not shown', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun',
  // Systems
  'Administrative area', 'Network', 'Private link', 'Peering', 'Starts or controls', 'Asynchronous', 'Sources', 'Before', 'After', 'Changes', '{number} in total', 'ADDED', 'REMOVED', 'MOVED', 'CHANGED', 'Arrow', 'Removed arrow', 'Added arrow', 'Archive', 'Moves later', 'Format', 'Writer', 'Examples', 'Who can read', 'all levels', 'Part of the loop', 'Closes a loop', 'Number of items that use it', '{number} IN', 'The left item uses the right item', 'Goes back', 'Visible', 'to the user', 'Invisible', 'Genesis', 'Custom-built', 'Product', 'Commodity', 'Needs', 'Moves to', 'includes', 'extends', 'includes: always does this too', 'extends: adds to it in some cases', 'Most important use', 'Host', 'Most important host', 'New', 'Changed', 'Removed', 'Write this text', 'Put your own value here', 'Most important part',
  // Data and code
  'Primary key', 'Foreign key', 'Unique', 'Not null', 'Index', 'Indexes', '+ 1 more column', '+ {number} more columns', 'Deleted with the row that it refers to', 'Refers to an entity', 'Is a kind of', 'Implements', 'Owns', 'Has', 'Knows', 'Small molecule', 'Protein', 'Uses or makes', 'Catalysis', 'Catalysis or control', 'Inhibition', 'Reversible', 'Full', 'Read, write', 'Read', 'None', 'Source: {name}', '{number} bits in total', '1 bit', '{number} bits', 'bit {number}', 'bits {numbers}',
  // Behaviour
  'Most important path', 'Back to an earlier step', 'Most important step', 'Most important handoff', 'Most important state', 'Most important event', 'Most important message', 'Only one case happens', 'Happens only in this case', 'Happens again and again', 'In', 'Out', 'Next station', 'Writes to the centre', 'Same direction', 'Opposite direction', 'Delay', 'Reinforcing loop', 'Balancing loop',
  // Time and order
  'Task', 'Most important task', 'The project takes {time}', 'CRITICAL', 'Early', 'Late', 'Free time', 'Has free time', 'Critical path: a delay here moves the finish', 'Early and late: start \u2192 finish', 'Command', 'View', 'Drop', 'Terminal', 'Station', 'Junction', 'Enclosure', 'Chamber', 'Buried', 'Duct', 'Aerial', 'Surface', 'Indoor', 'Subsea', 'measured', 'surveyed', 'estimated', 'Documents', 'Created', 'Moved', 'Handled', 'Inspected', 'Waits', 'Filed', 'Destroyed', 'Data copied', 'Arrives', 'From: {name}', '1 copy', '{number} copies', 'At the end: {text}', 'W', 'Longest wait', 'Total time', 'Work', 'Share of work', 'Time in {unit}, not to scale. High: waiting. Low: work', 'Time of an operation', 'Nobody waits for it', 'Critical path: a faster operation here makes the request faster', 'Stop', 'The lines meet here', 'Most important line', 'Steep line: fast. Thick line: a stop', 'Most important train', '{number} min', '{hours} h', '{hours} h {number} min', 'Serves', 'Shortest time', 'One step at a time', 'What you need', 'Step: do this with all that is on its left',
  // People and boards
  'Team', 'Nobody is responsible', 'Approval', 'Responsible: does the work', 'Accountable: answers for the result', 'Consulted: gives advice', 'Informed: is told', 'Blocked', 'Waiting', 'Done', '{number} / max {limit}', '+ {number} more', 'More cards than the limit', 'Happy', 'Neutral', 'Unhappy', 'Does', 'Notes', 'Need', 'Evidence', 'Customer', 'Front stage', 'Backstage', 'Support', 'Line of visibility', 'Line of interaction', 'Line of internal interaction', 'Hidden from the customer', 'No action in this stage', 'The first release ends here', 'Highest risk', 'Source', 'Requirement', 'Satisfied by', 'Verified by', 'No source', 'No design', 'No test', 'gap', 'Gap: the link is missing', 'Meets the need', 'Does not meet the need', 'Our choice', 'not known', 'Decision', 'Cost {amount}', 'Chance, with the expected value', 'Chance, with the expected value after the cost', 'Best value', 'Best values', 'Result', 'If', 'And', 'Then', 'All values', 'All other cases', 'Each case has exactly one result', 'Most important rule',
  // Quantities and charts
  'Increase', 'Decrease', 'Change', 'Most important flows', 'From {name} to {other}', 'From {name}', 'To {name}', 'Through {name}', 'Flow, in {unit}', 'Other flows, in {unit}', 'Total of {number} periods', 'highest {number}', '{percent} continue', 'Area and number: {name}', 'Trend', 'Trend of the other points', '{number} above the trend', '{number} below the trend', 'One of {number} values', 'Middle half of the values', 'Median', 'Lowest to highest', 'Lowest to highest, without outliers', 'Outlier', '{part} of the {whole}', '{number} of 100 {unit}', '{number} others', '{number} remaining', 'Number {number}', 'no change', 'was {number}', '{number} points', 'Multiply the parts', 'Add the parts', 'Subtract this part', 'Most important driver', 'Base', 'Lowest result', 'Highest result', 'A new month starts', 'In the bars: the change of the factor', 'Short pieces: the time of the operation itself, between its parts', 'Most important factor', 'Few', 'No {unit}',
  // Space
  'Scale', 'The heights are to scale.', 'The heights are to scale, but not {names}.', 'with {names}', 'Most important building', 'Most important room', 'Road', 'Wall {size}', 'Walls {size}',
  // The kind of a node, for a style with `tags`
  'CLIENT', 'SERVICE', 'DATA', 'EXTERNAL', 'SECURITY', 'CLOUD', 'ENDPOINT', 'TEAM', 'PERSON', 'GAP', 'APPROVAL',
] as const;
export type Word = typeof WORDS[number];

const PLACE = /\{(\w+)\}/g;
export const places = (text: string): string[] => [...text.matchAll(PLACE)].map(m => m[1]);
/** A word of the program in the language of the style. `values` go in the places, in the order of the English text. */
export function word(style: Pick<Style, 'words'>, key: Word, ...values: (string | number)[]): string {
  const names = places(key); return (style.words[key] ?? key).replace(PLACE, (_, name) => String(values[names.indexOf(name)]));
}
