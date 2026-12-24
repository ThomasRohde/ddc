// To draw a new diagram type, write a layout and add it here.
import { architecture } from './architecture.ts';
import type { Layout } from './common.ts';
import { axonometricPlan } from './axonometric-plan.ts';
import { dbSchema } from './db-schema.ts';
import { dependency } from './dependency.ts';
import { flowchart } from './flowchart.ts';
import { gantt } from './gantt.ts';
import { sankey } from './sankey.ts';
import { sbgn } from './sbgn.ts';
import { sequence } from './sequence.ts';
import { state } from './state.ts';
import { streamgraph } from './streamgraph.ts';
import { swimlane } from './swimlane.ts';
import { waterfall } from './waterfall.ts';
import { arcDiagram } from './arc-diagram.ts';
import { er } from './er.ts';
import { loop } from './loop.ts';
import { medallion } from './medallion.ts';
import { umlClass } from './uml-class.ts';
import { wardley } from './wardley.ts';

export const LAYOUTS: Record<string, Layout> = { architecture, sequence, swimlane, waterfall, gantt, state, sbgn, sankey, streamgraph, 'db-schema': dbSchema, 'axonometric-plan': axonometricPlan, flowchart, dependency, er, loop, medallion, wardley, 'arc-diagram': arcDiagram, 'uml-class': umlClass };
