// To draw a new diagram type, write a layout and add it here.
import { architecture } from './architecture.ts';
import type { Layout } from './common.ts';
import { gantt } from './gantt.ts';
import { sequence } from './sequence.ts';
import { swimlane } from './swimlane.ts';
import { waterfall } from './waterfall.ts';

export const LAYOUTS: Record<string, Layout> = { architecture, sequence, swimlane, waterfall, gantt };
