// To draw a new diagram type, write a layout and add it here.
import { heatmap, marimekko, treemap, unitGrid } from './area.ts';
import { architecture } from './architecture.ts';
import { architectureDelta } from './architecture-delta.ts';
import { scheduleNetwork } from './schedule-network.ts';
import { axonometricPlan } from './axonometric-plan.ts';
import { bar, dumbbell, stackedBar } from './bar.ts';
import { capabilityMap } from './capability-map.ts';
import { causalLoop } from './causal-loop.ts';
import { comparison } from './comparison.ts';
import { decisionTree } from './decision-tree.ts';
import { mindmap } from './mindmap.ts';
import { raci } from './raci.ts';
import type { Layout } from './common.ts';
import { dbSchema } from './db-schema.ts';
import { dependency } from './dependency.ts';
import { eventModeling } from './event-modeling.ts';
import { exploded } from './exploded.ts';
import { fishbone } from './fishbone.ts';
import { boxes } from './boxes.ts';
import { flowchart } from './flowchart.ts';
import { gantt } from './gantt.ts';
import { gitGraph } from './git-graph.ts';
import { journey } from './journey.ts';
import { kanban } from './kanban.ts';
import { bump, line, ridgeline, slopegraph } from './line.ts';
import { nested } from './nested.ts';
import { packetStructure } from './packet-structure.ts';
import { procedureChart } from './procedure-chart.ts';
import { funnel, layers, pyramid } from './pyramid.ts';
import { quadrant, scenarios } from './position.ts';
import { requirementTraceability } from './requirement-traceability.ts';
import { routeStrip } from './route-strip.ts';
import { polar, radar } from './round.ts';
import { sankey } from './sankey.ts';
import { sbgn } from './sbgn.ts';
import { beeswarm, boxPlot, scatter } from './scatter.ts';
import { securityMatrix } from './security-matrix.ts';
import { sequence } from './sequence.ts';
import { serviceBlueprint } from './service-blueprint.ts';
import { state } from './state.ts';
import { steps } from './steps.ts';
import { storyMap } from './story-map.ts';
import { streamgraph } from './streamgraph.ts';
import { swimlane } from './swimlane.ts';
import { timeline } from './timeline.ts';
import { orgChart, tree } from './tree.ts';
import { venn } from './venn.ts';
import { waterfall } from './waterfall.ts';
import { arcDiagram } from './arc-diagram.ts';
import { er } from './er.ts';
import { loop } from './loop.ts';
import { medallion } from './medallion.ts';
import { umlClass } from './uml-class.ts';
import { wardley } from './wardley.ts';
import { deployment } from './deployment.ts';
import { dpIntegration } from './dp-integration.ts';
import { highLevel } from './high-level.ts';
import { itState } from './it-state.ts';
import { process } from './process.ts';
import { useCase } from './use-case.ts';
import { network } from './network.ts';
import { fileTree } from './file-tree.ts';
import { decisionTable } from './decision-table.ts';
import { driverTree } from './driver-tree.ts';
import { valueStream } from './value-stream.ts';
import { trace } from './trace.ts';
import { tornado } from './tornado.ts';
import { calendar } from './calendar.ts';
import { railroad } from './railroad.ts';
import { transitMap } from './transit-map.ts';
import { trainGraph } from './train-graph.ts';
import { recipe } from './recipe.ts';
import { roadmap } from './roadmap.ts';
import { scorecard } from './scorecard.ts';
import { combo } from './combo.ts';
import { forecast } from './forecast.ts';
import { costCurve } from './cost-curve.ts';
import { range } from './range.ts';
import { issueTree } from './issue-tree.ts';
import { riskMatrix } from './risk-matrix.ts';
import { maturity } from './maturity.ts';
import { techRadar } from './tech-radar.ts';
import { survey } from './survey.ts';
import { pareto } from './pareto.ts';
import { expectationCurve } from './expectation-curve.ts';

export const LAYOUTS: Record<string, Layout> = { graph: boxes, architecture, sequence, swimlane, waterfall, gantt, state, sbgn, sankey, streamgraph, 'db-schema': dbSchema, 'axonometric-plan': axonometricPlan, flowchart, dependency,
  tree, 'org-chart': orgChart, nested, venn, pyramid, funnel, layers,
  kanban, journey, 'service-blueprint': serviceBlueprint, 'story-map': storyMap, 'requirement-traceability': requirementTraceability, 'dp-security-matrix': securityMatrix, fishbone, 'packet-structure': packetStructure,
  bar, 'stacked-bar': stackedBar, dumbbell, line, slopegraph, ridgeline, bump,
  scatter, bubble: scatter, beeswarm, 'box-plot': boxPlot,
  er, loop, medallion, wardley, 'arc-diagram': arcDiagram, 'uml-class': umlClass,
  deployment, 'dp-integration': dpIntegration, 'high-level': highLevel, 'it-state': itState, process, 'data-flow': process, 'architecture-delta': architectureDelta, 'schedule-network': scheduleNetwork,
  timeline, 'route-strip': routeStrip, steps, 'git-graph': gitGraph, 'procedure-chart': procedureChart, 'event-modeling': eventModeling,
  heatmap, treemap, marimekko, 'unit-grid': unitGrid, radar, polar,
  quadrant, scenarios, exploded,
  'capability-map': capabilityMap, raci, comparison, mindmap, 'decision-tree': decisionTree, 'causal-loop': causalLoop,
  'use-case': useCase, network, 'file-tree': fileTree, 'decision-table': decisionTable, 'driver-tree': driverTree, 'value-stream': valueStream, trace, tornado, calendar, railroad, 'transit-map': transitMap, 'train-graph': trainGraph, recipe,
  roadmap, scorecard, combo, forecast, 'cost-curve': costCurve, range, 'issue-tree': issueTree, 'risk-matrix': riskMatrix, maturity, 'tech-radar': techRadar, survey, pareto, 'expectation-curve': expectationCurve };
