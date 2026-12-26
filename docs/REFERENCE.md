# Language reference

This file is made from `src/language/grammar.ts`. The command shows the same information in small parts: start with `saydraw help`.

## Rules

- The first line is the diagram type and the title: `architecture "Payments"`.
- The second line is `about "One sentence that describes the diagram."`. It is necessary in all types. The drawing does not show it: it is a hidden description for a screen reader. The title of the first line shows on an HTML page. In an SVG it is hidden too, so that you can write your own title above the drawing.
- Write one statement on each line. All texts have double quotes. Use `\"` for a quote in a text.
- An id has no quotes. It has letters, digits, `_` and `-`, and starts with a letter. Each id is unique in the file.
- A line in a block has an indent of 2 spaces more than the block. Do not use tabs. Nothing closes a block.
- There is one arrow: `a -> b`. It points where the data or the work goes: `queue -> worker "jobs"`. If its text is an action, it starts at the item that acts: `worker -> queue "reads jobs"`. Arrows have no indent, except in `alt`, `else`, `opt` and `loop` blocks. Arrow labels are short, but complete: 1 to 4 words, such as "sends the invoice".
- `async` (a dotted line) marks an event or a job: the sender does not wait. `return` (a dashed line) marks an arrow that goes back, such as an answer or a retry. `focal` (the accent colour) marks the most important item. If you know why, write the reason after it, in 40 characters or fewer: `focal "Decides the date"`. The reader sees this text. Write a fact that the drawing does not show, such as a cause, a number or a risk. If you have no such fact, write only `focal`: do not invent a reason, and do not repeat what an arrow or a name shows.
- A loop of arrows must have `return` on the arrow that goes back.
- If the facts have a source, add `source "Annual report 2026"`. It is optional in all types, and the drawing shows it at the bottom.
- `#` starts a comment.
- There are no colours, fonts or page positions. A separate style sets them.

In the forms below, `[ ]` means optional and `a|b` means one of these words. Do not write the brackets. `branch-id` means the id of a branch. Values with a name, such as `at 10 10`, and words such as `focal` can be in any order at the end of the line.

Types with **hints** can also have `main a -> b -> c` (put these in one straight line, which turns only if it is too long for a page) and `rank a b c` (put these at the same distance from the start).

```
architecture "Payments"
about "A web client pays through one service."

input web "Web client"
zone "Core"
  service pay "Payments" "java:8080" focal
  store db "Ledger DB"

web -> pay "HTTPS"
pay -> db "WRITE"
main web -> pay -> db
```

## Boxes and arrows

### architecture

Components and their connections.

```
architecture "Title"
zone "text"
  input|service|store|external|security id "text" ["text"] [icon name] [focal ["why"]] [optional]
admin "text"
  admin "text"
  network id "text"
    network id "text"
    input|service|store|external|security id "text" ["text"] [icon name] [focal ["why"]] [optional]
    endpoint id "text" ["text"] for managed-id [focal ["why"]]
  managed id "text" ["text"] [icon name] [focal ["why"]]
network id "text"
input|service|store|external|security id "text" ["text"] [icon name] [focal ["why"]] [optional]
from -> to ["text"] [async] [focal ["why"]] [return] [peering]
```

Necessary: at least 2 of `input`, `service`, `store`, `external`, `security`, `managed`, `endpoint`.

A queue or a cache is a `store`. A `managed` item is a cloud service in an `admin` area. An `endpoint` is its private address in a network. If a service reads and writes the same store, use two arrows, so that the reader sees both directions: `worker -> files "WRITE"` and `files -> worker "READ"`. If it only reads, both directions are correct: `queue -> worker "jobs"` or `worker -> queue "reads jobs"`. The text must fit the direction. `optional` is an item that the system can work without. `peering` is a line between two networks.

An icon is optional, such as `icon database`. Use icons for all nodes of a diagram, or for none. `saydraw help icons` shows the names.

Limits: nodes: 2 to 16 (more than 9 gives a warning); zone: up to 5 (more than 3 gives a warning); admin: up to 2; network: up to 4; arrows: up to 24 (more than 12 gives a warning); arrow label: 32 characters (more than 24 gives a warning); focal: up to 2. Each item with an id has an arrow, but a `managed` or an `endpoint` item can be without one. This type has **hints**.

Examples: [architecture.dd](../examples/architecture.dd), [authority.dd](../examples/authority.dd), [containment.dd](../examples/containment.dd), [two-networks.dd](../examples/two-networks.dd)

### architecture-delta

The same system before and after a change.

```
architecture-delta "Title"
before "text"
after "text"
input|service|store|external|security id "text" ["text"] [icon name] [was "text"] [focal ["why"]] [added] [removed] [moved]
from -> to ["text"] [was "text"] [async] [focal ["why"]] [return] [added] [removed]
```

Necessary: at least 2 of `input`, `service`, `store`, `external`, `security`; 1 `before`; 1 `after`.

`before` and `after` are the names of the two versions. An item with no flag did not change. If an arrow goes to a new place, mark the old arrow `removed` and the new arrow `added`. `moved` is an item that is now in a different place in the flow: the drawing shows the old place and the new one.

An icon is optional, such as `icon database`. Use icons for all nodes of a diagram, or for none. `saydraw help icons` shows the names.

Limits: nodes: 2 to 10 (more than 8 gives a warning); arrows: up to 14 (more than 10 gives a warning); arrow label: 32 characters (more than 24 gives a warning); focal: up to 2. Each item with an id has an arrow. `was` is the old second text of an item, or the old text of an arrow. The new text is in its usual place. This type has **hints**.

Examples: [architecture-delta.dd](../examples/architecture-delta.dd)

### it-state

The current IT landscape and its problems.

```
it-state "Title"
zone "text"
  input|service|store|external|security id "text" ["text"] [icon name] [focal ["why"]]
footer "text" ["text"] [icon name]
from -> to ["text"] [manual] [async] [focal ["why"]] [return]
```

Necessary: at least 2 `zone`; at least 2 of `input`, `service`, `store`, `external`, `security`.

A system with no known connection needs no arrow. Put it in its zone. `manual` is an arrow that a person does by hand. Its label can say who does it and how often: `sheet -> erp "Anna types it, daily" manual`. `footer` is only for something that all zones use.

An icon is optional, such as `icon database`. Use icons for all nodes of a diagram, or for none. `saydraw help icons` shows the names.

Limits: zone: 2 to 5 (more than 4 gives a warning); nodes: 2 to 20; footer: up to 3; arrows: up to 24 (more than 12 gives a warning); arrow label: 36 characters (more than 28 gives a warning); focal: up to 2.

Examples: [it-state.dd](../examples/it-state.dd)

### high-level

A data platform from sources to users, by phase.

```
high-level "Title"
source id "text" ["text"] [icon name]
platform "text"
phase "text"
  component id "text" ["text"] [icon name] [focal ["why"]]
consumer|bar id "text" ["text"] [icon name]
crosscut "text" ["text"] [icon name]
from -> to ["text"] [async] [focal ["why"]] [return]
```

Necessary: at least 1 `source`; at least 2 `phase`; at least 2 `component`.

A `consumer` is a user or a team, on the right of the platform. A tool that reads a store and writes back to it goes in the phase of the store, with two arrows: `store -> tool "raw data"` and `tool -> store "tables"`. `platform` is the name on the frame. Give each item an icon, if there is one that fits. `bar` is one wide item above all phases, such as a store that all of them use. `crosscut` is a subject for the whole platform, such as "Security", below the phases.

An icon is optional, such as `icon database`. Use icons for all nodes of a diagram, or for none. `saydraw help icons` shows the names.

Limits: source: 1 to 6 (more than 4 gives a warning); phase: 2 to 6; component: 2 to 16 (more than 9 gives a warning); consumer: up to 6 (more than 4 gives a warning); platform: up to 1; bar: up to 1; crosscut: up to 3; arrows: up to 24 (more than 14 gives a warning); arrow label: 32 characters (more than 24 gives a warning); focal: up to 2. Each item with an id has an arrow. An item can have up to 3 outgoing arrows.

Examples: [high-level.dd](../examples/high-level.dd)

### dp-integration

What connects to a data platform, and with which protocol.

```
dp-integration "Title"
source id "text" ["text"] [icon name]
platform "text"
  bar|component id "text" ["text"] [icon name] [focal ["why"]]
consumer id "text" ["text"] [icon name]
footer "text" ["text"] [icon name]
from -> to ["text"] [async] [focal ["why"]] [return]
```

Necessary: 1 `platform`; at least 1 of `bar`, `component`.

A `component` is one part of the platform. A `bar` is a part that all the others use, or the only way in: it is as wide as the platform. `footer` is something that the whole platform uses. The text of an arrow is the protocol.

An icon is optional, such as `icon database`. Use icons for all nodes of a diagram, or for none. `saydraw help icons` shows the names.

Limits: source: up to 6; consumer: up to 6; platform items: 1 to 9 (more than 6 gives a warning); footer: up to 3; arrows: up to 24; arrow label: 32 characters (more than 24 gives a warning); focal: up to 2. Each item with an id has an arrow.

Examples: [dp-integration.dd](../examples/dp-integration.dd)

### medallion

Data tiers, from raw data to archive.

```
medallion "Title"
source id "text" ["text"]
tier id "text" ["text"] [focal ["why"]] [archive]
  tool|format|writer "text"
  example "text" "text" ...
reader "text" ["text"] reads tier-id to tier-id
path "text" "text"
from -> to ["text"] [focal ["why"]] [async]
```

Necessary: at least 3 `tier`.

The text of an arrow is the job that moves the data, such as `bronze -> silver "QUALITY JOB"`. `source` is where the data comes from, on the left, with an arrow to the first tier. `reader "Analysts" reads silver to gold` is a bar below the tiers that these people can read. For one tier, write it two times: `reads gold to gold`. `path "SQL" "Trino INSERT INTO"` is a line below the tiers that tells how a kind of job works.

Limits: source: up to 1; tier: 3 to 6; reader: up to 5; path: up to 2; in one `tier`: 1 `example`; arrows: up to 6; arrow label: 22 characters (more than 14 gives a warning); focal: up to 2. Each item with an id has an arrow. Each arrow goes to the next tier.

Examples: [medallion.dd](../examples/medallion.dd)

### deployment

Where the software runs.

```
deployment "Title"
zone "text"
  zone "text"
  host id "text" ["text"] [icon name] [copies 10] [focal ["why"]]
    artifact [id] "text" ["text"] [focal ["why"]]
from -> to ["text"] [async] [focal ["why"]] [return]
```

Necessary: at least 1 `zone`; at least 1 `host`.

A `zone` can be in a different zone, such as a cluster in a region. `copies` is the number of equal hosts. An `artifact` is a program on the host. Give it an id if it has its own arrows, such as `artifact api "Orders API"`. Two programs on the same host can have an arrow, if their lines are one after the other. Put `focal` on the program if the program is important, not its host. Start an arrow at the host or program that acts, and let its text say what it does: `worker -> queue "reads jobs"`. A zone in a zone counts as a zone.

An icon is optional, such as `icon database`. Use icons for all nodes of a diagram, or for none. `saydraw help icons` shows the names.

Limits: zone: 1 to 5 (more than 3 gives a warning); host: 1 to 10 (more than 6 gives a warning); artifact: up to 18 (more than 9 gives a warning); arrows: up to 16 (more than 8 gives a warning); arrow label: 32 characters (more than 24 gives a warning); focal: up to 2. Each item with an id has an arrow, but an `artifact` can be without one. This type has **hints**.

Examples: [deployment.dd](../examples/deployment.dd)

### dependency

What depends on what.

```
dependency "Title"
package id "text" ["text"] [focal ["why"]]
external id "text" ["text"]
from -> to ["text"] [return] [focal ["why"]]
```

Necessary: at least 2 of `package`, `external`.

`web -> core` means that web uses core. `package` is yours, and `external` is from a different owner. If there is a loop, put `return` on the arrow that closes it.

Limits: nodes: 2 to 16 (more than 9 gives a warning); arrows: up to 28 (more than 14 gives a warning); arrow label: 32 characters (more than 24 gives a warning); focal: up to 2. Each item with an id has an arrow. There can be one loop. This type has **hints**.

Examples: [dependency.dd](../examples/dependency.dd)

### arc-diagram

Dependencies along one line. The order of the lines is the order on the page.

```
arc-diagram "Title"
package id "text"
from -> to ["text"] [return] [focal ["why"]]
```

Necessary: at least 3 `package`.

`cart -> pricing` means that cart uses pricing. Write a package before the packages that it uses. An arrow to an earlier package needs `return`.

Limits: package: 3 to 16 (more than 9 gives a warning); arrows: up to 28 (more than 14 gives a warning); arrow label: 14 characters; focal: up to 1. Each item with an id has an arrow.

Examples: [arc-diagram.dd](../examples/arc-diagram.dd)

### graph

Boxes, arrows and groups of any kind. Use it if no other type fits.

```
graph "Title"
group id "text"
  group id "text"
  box|input|service|store|external|security id "text" ["text"] [icon name] [focal ["why"]]
  decision|terminal id "text" ["text"] [focal ["why"]]
box|input|service|store|external|security id "text" ["text"] [icon name] [focal ["why"]]
decision|terminal id "text" ["text"] [focal ["why"]]
from -> to ["text"] [weak] [strong] [both] [line] [focal ["why"]]
```

Necessary: at least 1 of `box`, `input`, `service`, `store`, `external`, `security`, `decision`, `terminal`.

Look first for a type with the right meaning, such as `architecture`, `flowchart` or `dependency`: it knows more about its subject. A `box` is any item. `store` is data, `decision` is a question, and `terminal` is a start or an end. A `group` can be in a group. Loops need no special word. `weak` is a dotted arrow for something indirect or optional, and `strong` is a thick one. `both` has an arrowhead at each end, and `line` has none. In the second text, `\n` starts a new line.

An icon is optional, such as `icon database`. Use icons for all nodes of a diagram, or for none. `saydraw help icons` shows the names.

Limits: nodes: 1 to 60 (more than 12 gives a warning); group: up to 14 (more than 5 gives a warning); arrows: up to 100 (more than 16 gives a warning); arrow label: 240 characters (more than 28 gives a warning); focal: up to 2. Each item with an id has an arrow. An arrow can start or end at a group, but not go from a group to itself. This type has **hints**.

Examples: [graph.dd](../examples/graph.dd)

### flowchart

Steps and decisions.

```
flowchart "Title"
start id "text"
step id "text" ["text"] [focal ["why"]]
decision id "text" [focal ["why"]]
merge id
end id "text" [focal ["why"]]
from -> to ["text"] [focal ["why"]] [return]
```

Necessary: at least 2 of `start`, `step`, `decision`, `end`; 1 `start`; at least 1 `end`.

A `decision` is a question with 2 or 3 exits, and each exit has a label, such as `check -> send "YES"`. `merge` is a small dot where paths come together. It has no text.

Limits: nodes: 2 to 16 (more than 9 gives a warning); end: 1 or more; arrows: up to 24 (more than 12 gives a warning); arrow label: 32 characters (more than 24 gives a warning); focal: up to 2. Each item with an id has an arrow. An `end` has no outgoing arrow. This type has **hints**.

Examples: [flowchart.dd](../examples/flowchart.dd)

### state

States and the events that change them.

```
state "Title"
state id "text" ["text"] [initial] [final] [focal ["why"]]
from -> to ["text"] [focal ["why"]] [return]
```

Necessary: at least 2 `state`.

`main` is the usual path. An end that is not usual, such as "Lost" or "Cancelled", does not go in it: the drawing puts it below its source.

Limits: state: 2 to 14 (more than 9 gives a warning); arrows: up to 24 (more than 12 gives a warning); arrow label: 36 characters (more than 28 gives a warning); focal: up to 2. Each item with an id has an arrow. Exactly one state is `initial`. A `final` state has no outgoing arrow. This type has **hints**.

Examples: [state.dd](../examples/state.dd)

### swimlane

Who does which step.

```
swimlane "Title"
lane "text"
  step id "text" ["text"] [focal ["why"]]
  decision id "text" [focal ["why"]]
from -> to ["text"] [focal ["why"]] [return] [async]
```

Necessary: at least 2 `lane`; at least 2 of `step`, `decision`.

A `decision` is a question with 2 or 3 exits, and each exit has a label, such as `check -> send "YES"`.

Limits: lane: 2 to 6 (more than 5 gives a warning); step: 2 to 16 (more than 9 gives a warning); arrows: up to 24 (more than 12 gives a warning); arrow label: 32 characters (more than 24 gives a warning); focal: up to 2. Each item with an id has an arrow. This type has **hints**.

Examples: [swimlane.dd](../examples/swimlane.dd)

### process

Who does what, with which data and tools.

```
process "Title"
stage id "text" [focal ["why"]]
lane "text" [code "text"]
  task id "text" ["text"] at stage-id [tool "text"] [in "text"] [out "text"] [focal ["why"]]
from -> to ["text"] [async] [focal ["why"]] [return]
```

Necessary: at least 1 `lane`; at least 2 `stage`; at least 2 `task`.

`stage` lines are the columns, from left to right. `tool`, `in` and `out` show in the task with their names: the tool, and the data that the task receives and makes. A task that uses what the task before it made needs an `in`. `code` is a short name for the lane, if it has one.

Limits: lane: 1 to 6; stage: 2 to 12; task: 2 to 18 (more than 12 gives a warning); arrows: up to 24 (more than 12 gives a warning); arrow label: 32 characters (more than 24 gives a warning); focal: up to 3. Each item with an id has an arrow. A lane can have 3 tasks at one stage.

Examples: [process.dd](../examples/process.dd)

### data-flow

How data moves between roles. The syntax is the same as process.

```
data-flow "Title"
stage id "text" [focal ["why"]]
lane "text" [code "text"]
  task id "text" ["text"] at stage-id [tool "text"] [in "text"] [out "text"] [focal ["why"]]
from -> to ["text"] [async] [focal ["why"]] [return]
```

Necessary: at least 1 `lane`; at least 2 `stage`; at least 2 `task`.

`stage` lines are the columns, from left to right. `tool`, `in` and `out` show in the task with their names: the tool, and the data that the task receives and makes. A task that uses what the task before it made needs an `in`. `code` is a short name for the lane, if it has one.

Limits: lane: 1 to 4; stage: 2 to 6; task: 2 to 16 (more than 9 gives a warning); arrows: up to 24 (more than 12 gives a warning); arrow label: 32 characters (more than 24 gives a warning); focal: up to 3. Each item with an id has an arrow. A lane can have 3 tasks at one stage.

Examples: [data-flow.dd](../examples/data-flow.dd)

### loop

A cycle that writes to a shared centre.

```
loop "Title"
hub "text" ["text"]
station "text" ["text"] [writes "text"] [focal ["why"]]
```

Necessary: 1 `hub`; at least 3 `station`.

The stations are in the order of the cycle, and the program draws the arrows between them. `writes` is what a station puts in the hub, on a line to the centre. A station without `writes` has no such line.

Limits: station: 3 to 9 (more than 8 gives a warning); focal: up to 1.

Examples: [loop.dd](../examples/loop.dd)

### sankey

Where a quantity goes.

```
sankey "Title"
unit "text"
stage "text"
  node id "text"
from -> to 10 [focal ["why"]]
```

Necessary: 1 `unit`; at least 2 `stage`; at least 3 `node`.

A flow can go past a stage: do not invent a node such as "No treatment". Each flow needs a quantity, and a middle node sends all that it receives, or it is an end and sends nothing. If you do not know how a quantity divides, ask. Do not invent it.

Limits: stage: 2 to 5; node: 3 to 14 (more than 8 gives a warning); arrows: up to 20 (more than 12 gives a warning); focal: up to 2. Each item with an id has an arrow.

Examples: [sankey.dd](../examples/sankey.dd)

### er

Entities and their relations.

```
er "Title"
entity id "text" [focal ["why"]]
  field "text" [key] [ref]
from -> to ["text"] [from "text"] [to "text"] [focal ["why"]]
```

Necessary: at least 1 `entity`.

A key field has `key`, and a field that points to an entity has `ref`. The texts in `from` and `to` are the quantities at each end, such as "1", "0..1", "N" and "1..*". Use `db-schema` if SQL types or deletes are important.

Limits: entity: 1 to 12 (more than 8 gives a warning); arrows: up to 20 (more than 12 gives a warning); arrow label: 28 characters (more than 18 gives a warning); focal: up to 1. Each item with an id has an arrow. This type has **hints**.

Examples: [er.dd](../examples/er.dd)

### db-schema

Tables, columns and foreign keys.

```
db-schema "Title"
schema "text"
  table id "text"
    column name "text" [references name name] [key] [unique] [required] [cascade]
    more 10
    index "text"
table id "text"
```

Necessary: at least 1 `table`.

The text of a column is its SQL type. `references books id` means the column `id` in the table `books`. `cascade` means that these rows are deleted with the row they refer to. A column name can be used again in a different table. A table can have some of its columns only: `more 6` means six more columns that are not shown. There is no `focal` here, because the accent colour marks `cascade`. `schema` is a group of tables, and it is optional. Its tables are below it, with an indent.

Limits: table: 1 to 8 (more than 5 gives a warning); in one `table`: up to 14 `column` (more than 8 gives a warning). All tables together can have up to 12 columns with `references` (more than 6 gives a warning).

Examples: [db-schema.dd](../examples/db-schema.dd)

### uml-class

Classes, their members and their relations.

```
uml-class "Title"
class id "text" [focal ["why"]]
  field|method "text"
abstract id "text" [focal ["why"]]
  field|method "text"
interface id "text" [focal ["why"]]
  method "text"
from -> to extends|implements|owns|has|uses|knows ["text"] [from "text"] [to "text"]
```

Necessary: at least 1 of `class`, `abstract`, `interface`.

Read an arrow as a sentence: `circle -> shape extends`, `car -> wheel owns from "1" to "4"`. `owns`: the part is deleted with the owner. `has`: the part can exist alone. `uses`: a short need. `knows`: a plain link. `from` and `to` are the quantities at each end.

Limits: classes: 1 to 36 (more than 7 gives a warning); in one `class` or `abstract`: up to 20 `field` (more than 5 gives a warning), up to 24 `method` (more than 5 gives a warning); in one `interface`: up to 24 `method` (more than 5 gives a warning); arrows: up to 48 (more than 8 gives a warning); arrow label: 48 characters (more than 14 gives a warning); focal: up to 1. Each item with an id has an arrow. This type has **hints**.

Examples: [uml-class.dd](../examples/uml-class.dd)

### sbgn

A biological process.

```
sbgn "Title"
compartment "text"
  molecule id "text" ["text"] [protein] [focal ["why"]]
  process id "text" [focal ["why"]]
  sink id
molecule id "text" ["text"] [protein] [focal ["why"]]
process id "text" [focal ["why"]]
sink id
from -> to [return] [reversible] [modulates] [inhibits]
```

Necessary: at least 1 `molecule`; at least 1 `process`.

An arrow goes from a molecule to a process, or from a process to a molecule. In a cycle, mark one arrow with `return`: the one that closes the cycle. It has the same look as the other arrows. `modulates` makes a process faster, such as an enzyme: `enzyme -> reaction modulates`. `inhibits` makes it slower, such as a medicine that blocks the enzyme: `medicine -> reaction inhibits`. `reversible` is a process that goes in the two directions. Do not invent a second process for this. These two can go back to an earlier process without `return`. A molecule that only modulates is drawn as a protein, and the others as small molecules. Add `protein` to other proteins.

Limits: compartment: up to 1; molecule: 1 to 12 (more than 7 gives a warning); process: 1 to 8 (more than 6 gives a warning); sink: up to 2; arrows: up to 24 (more than 16 gives a warning); focal: up to 2. Each item with an id has an arrow. This type has **hints**.

Examples: [sbgn.dd](../examples/sbgn.dd)

### schedule-network

Task order. The program calculates the critical path.

```
schedule-network "Title"
unit "text"
task id "text" 10
from -> to
```

Necessary: 1 `unit`; at least 2 `task`.

The number of a task is its duration in the unit, and it can have decimals. `a -> b` means that b starts when a is ready. Do not calculate the start times: the program does it.

Limits: task: 2 to 14 (more than 8 gives a warning); arrows: up to 24 (more than 12 gives a warning). Each item with an id has an arrow. A duration is more than 0. There can be no loop.

Examples: [schedule-network.dd](../examples/schedule-network.dd)

### wardley

How visible and how mature each component is. Values are from 0 to 1.

```
wardley "Title"
component id "text" ["text"] visible 0.8 evolution 0.4 [to 0.6]
from -> to
```

Necessary: at least 2 `component`.

`visible 1` is near the user. `evolution 0` is new, and `evolution 1` is a common product. `to` is where the component moves.

Limits: component: 2 to 16 (more than 9 gives a warning); arrows: up to 24 (more than 12 gives a warning). Each item with an id has an arrow. Up to 2 components can have `to`, and it must be more than `evolution`.

Examples: [wardley.dd](../examples/wardley.dd)

### causal-loop

Factors that change each other, in loops. The program finds which loops grow and which loops limit.

```
causal-loop "Title"
factor id "text" [focal ["why"]]
loop "text" id id ...
from -> to same|opposite [delay]
```

Necessary: at least 2 `factor`; at least 1 `loop`.

`a -> b same`: if a goes up, b goes up. `opposite`: if a goes up, b goes down. `delay`: the effect comes late. A factor is a quantity that can go up or down: "Trust", not "Trust is lost". A `loop` line gives a loop its name and its factors in the order of the arrows. The program writes R (reinforcing) or B (balancing), so do not write it. Write a `loop` line only for the loops that you want to name.

Limits: factor: 2 to 14 (more than 9 gives a warning); loop: 1 to 4; arrows: up to 20 (more than 14 gives a warning); focal: up to 1. Each item with an id has an arrow.

Examples: [causal-loop.dd](../examples/causal-loop.dd)

### use-case

Who uses a system, and what they can do with it.

```
use-case "Title"
actor id "text"
system "text"
  case id "text" [focal ["why"]]
from -> to [includes] [extends]
```

Necessary: at least 1 `actor`; 1 `system`; at least 2 `case`.

An arrow from an actor to a case shows that the actor uses it. `pay -> check includes` means that "pay" always does "check" too. `gift -> pay extends` means that "gift" adds something to "pay", but only in some cases. An actor can also be a different system.

Limits: actor: 1 to 8 (more than 5 gives a warning); case: 2 to 16 (more than 9 gives a warning); arrows: up to 26 (more than 16 gives a warning); focal: up to 2. Each item with an id has an arrow. Each actor and each case has an arrow. An arrow of an actor goes to a case and has no word. An arrow between two cases has `includes` or `extends`. The arrows cannot make a loop.

Examples: [use-case.dd](../examples/use-case.dd)

### network

Networks, the machines in them, and their addresses.

```
network "Title"
net id "text" ["text"] [icon name]
host id "text" ["text"] [icon name] [focal ["why"]]
  on net-id ["text"]
```

Necessary: at least 1 `net`; at least 1 `host`.

The second text of a `net` is its range, such as "10.0.1.0/24". Leave it out if you do not know it, or if the network is the internet. A host that is `on` two or more networks connects them. Write the networks in the order from the outside to the inside.

An icon is optional, such as `icon database`. Use icons for all nodes of a diagram, or for none. `saydraw help icons` shows the names.

Limits: net: 1 to 6 (more than 4 gives a warning); host: 1 to 16 (more than 10 gives a warning); in one `host`: up to 4 `on` (more than 3 gives a warning); focal: up to 1. An address is in the range of its network, and no two hosts have the same address in a network. A host is on a network one time only.

Examples: [network.dd](../examples/network.dd)

### railroad

The syntax of a command or a language, as a track.

```
railroad "Title"
token|name "text" [focal ["why"]]
choice
  token|name "text" [focal ["why"]]
  choice
  optional
    token|name "text" [focal ["why"]]
    choice
    optional
    repeat ["text"]
      token|name "text" [focal ["why"]]
      choice
      optional
      repeat ["text"]
      sequence
        token|name "text" [focal ["why"]]
        choice
        optional
        repeat ["text"]
        sequence
    sequence
  repeat ["text"]
  sequence
optional
repeat ["text"]
sequence
```

Necessary: at least 1 of `token`, `name`.

A `token` is a text that you write as it is. A `name` is a place for your own value. The items of a `choice` are the possible ways: use `sequence` if one way has two or more items. The text after `repeat` is the separator, such as ",".

Limits: tokens and names: 1 to 40 (more than 20 gives a warning); levels: up to 7; focal: up to 1.

Examples: [railroad.dd](../examples/railroad.dd)

## Time and order

### sequence

Messages in time order.

```
sequence "Title"
input|service|store|external|security id "text" ["text"] [icon name] [focal ["why"]]
alt "text"
  alt "text"
  else "text"
    alt "text"
    else "text"
    opt "text"
      alt "text"
      else "text"
      opt "text"
      loop "text"
        alt "text"
        else "text"
        opt "text"
        loop "text"
        par "text"
          alt "text"
          else "text"
          opt "text"
          loop "text"
          par "text"
          and "text"
            alt "text"
            else "text"
            opt "text"
            loop "text"
            par "text"
            and "text"
            note id id ... "text"
          note id id ... "text"
        and "text"
        note id id ... "text"
      par "text"
      and "text"
      note id id ... "text"
    loop "text"
    par "text"
    and "text"
    note id id ... "text"
  opt "text"
  loop "text"
  par "text"
  and "text"
  note id id ... "text"
else "text"
opt "text"
loop "text"
par "text"
and "text"
note id id ... "text"
from -> to ["text"] [async] [focal ["why"]] [return]
```

Necessary: at least 2 of `input`, `service`, `store`, `external`, `security`.

An arrow from an item to itself is a step that it does alone, such as `door -> door "open"`. Do not draw such a step as an answer to a different item. An item is active from a call until its answer, so give each call its `return`. Only an answer is a `return`: a command, such as "show red light", is a new call, also if it goes back. A line with no indent after a block is not in the block. `else` lines have the same indent as `alt` lines, and there can be more than one. `par` with `and` is for things that happen at the same time. A block can be in a block. `note shop "Waits 30 s"` is a text on one lifeline, and `note shop bank "Uses TLS"` goes from one to the other.

An icon is optional, such as `icon database`. Use icons for all nodes of a diagram, or for none. `saydraw help icons` shows the names.

Limits: participants: 2 to 12 (more than 5 gives a warning); note: up to 20 (more than 4 gives a warning); arrows: up to 60 (more than 12 gives a warning); arrow label: 240 characters (more than 28 gives a warning); focal: up to 2. Each item with an id has an arrow.

Examples: [sequence.dd](../examples/sequence.dd), [sequence-parallel.dd](../examples/sequence-parallel.dd)

### gantt

Tasks with dates.

```
gantt "Title"
phase "text"
  task [id] "text" 2027-01-15 to 2027-01-15 [focal ["why"]]
marker "text" 2027-01-15 [after task-id]
```

Necessary: at least 1 `task`.

A `marker` is one important day. If a task decides that day, give the task an id: `task roof "Roof" 2027-03-01 to 2027-03-12` and `marker "Open" 2027-03-20 after roof`. This draws an arrow from the task to the day. A task includes its last day. `phase` is a group of tasks, and each task is in one.

Limits: task: 1 to 24 (more than 12 gives a warning); focal: up to 1.

Examples: [gantt.dd](../examples/gantt.dd)

### timeline

Events on a date line or a number line.

```
timeline "Title"
unit "text"
event "text" 2027-01-15 [note "text"] [focal ["why"]]
span "text" 2027-01-15 to 2027-01-15
break 2027-01-15 to 2027-01-15
```

Necessary: at least 2 `event`.

Write each date as exactly as you know it: a day `2027-01-15`, a month `2027-01` or a year `2027`. Do not invent a day. For hours, write `06:10`, or `2027-01-15T06:10` if the times are on more than one day. `unit` is only for numbers that are not years, such as `unit "km"`. A `span` that ends in a month goes to the end of that month.

Limits: event: 2 to 14 (more than 9 gives a warning); span: up to 12 (more than 8 gives a warning); break: up to 2; focal: up to 1.

Examples: [timeline.dd](../examples/timeline.dd)

### route-strip

Places along a road, pipe or cable, to scale.

```
route-strip "Title"
unit "text"
site "text" at 10 as terminal|station|junction|enclosure|chamber|support [basis measured|surveyed|estimated] [focal ["why"]]
drop "text" at 10 [basis measured|surveyed|estimated]
span 10 to 10 as buried|duct|aerial|surface|indoor|subsea [basis measured|surveyed|estimated]
break 10 to 10
```

Necessary: 1 `unit`; at least 2 `site`; at least 1 `span`.

Positions are in the unit, from the start of the route. A `span` starts and ends at a site. `break` leaves out a long part where nothing is. `basis` says how a position is known. Leave it out if you do not know. A `drop` is a branch from the route.

Limits: site: 2 to 14 (more than 9 gives a warning); span: 1 to 8; drop: up to 6; break: up to 2; focal: up to 1. Two spans or two breaks cannot be at the same place. A break has no site or drop in it.

Examples: [route-strip.dd](../examples/route-strip.dd)

### steps

A short method with numbered steps.

```
steps "Title"
step "text" ["text"] [icon name] [focal ["why"]]
```

Necessary: at least 3 `step`.

An icon is optional, such as `icon database`. Use icons for all nodes of a diagram, or for none. `saydraw help icons` shows the names.

Limits: step: 3 to 10 (more than 7 gives a warning); focal: up to 1. Exactly one step has `focal`.

Examples: [steps.dd](../examples/steps.dd)

### git-graph

Branches, commits and merges, in time order.

```
git-graph "Title"
branch id "text" [from commit-id]
commit id ["text"] on branch-id [tag "text"] [focal ["why"]]
merge id ["text"] on branch-id from commit-id [tag "text"] [focal ["why"]]
```

Necessary: at least 1 `branch`; at least 2 of `commit`, `merge`.

`from` needs the id of a commit or a merge, not of a branch. The order of the lines is the order in time. A merge goes on the receiving branch. The text of a commit says what it does, and `tag` is a version, such as `tag "v1.2"`.

Limits: branch: 1 to 7 (more than 5 gives a warning); commits: 2 to 20 (more than 16 gives a warning); focal: up to 2.

Examples: [git-graph.dd](../examples/git-graph.dd)

### procedure-chart

What happens to each document in an office procedure.

```
procedure-chart "Title"
office id "text"
document id "text" [copies 10] [source "text"] [final "text"]
step "text" by "text" [time "text"] [focal ["why"]]
  create document-id at office-id
  move document-id to office-id
  handle|inspect|delay|file|destroy document-id ["text"]
  copy document-id to document-id
```

Necessary: at least 1 `office`; at least 1 `document`; at least 2 `step`; at least 1 of `create`, `move`, `handle`, `inspect`, `delay`, `file`, `destroy`, `copy`.

`by` is the role of the person who does the step. The document moves only when there is a `move` line. `copy a to b` writes data from one document in another. `copies` is the number of copies of a document, and `source` is who it comes from. `final` says where it is at the end, such as `final "Filed for 5 years"`.

Limits: office: 1 to 4; document: 1 to 3; step: 2 to 12; move: up to 6; activities: 1 to 24; focal: up to 2. A document must have a `create` line before any other line about it.

Examples: [procedure-chart.dd](../examples/procedure-chart.dd)

### event-modeling

Commands, events and views, by stage.

```
event-modeling "Title"
stage "text"
  command|event|view "text" [focal ["why"]]
```

Necessary: at least 2 `stage`.

A `command` is what somebody asks for, an `event` is what then occurred, and a `view` is what the reader of the data sees. A stage can have only some of them.

Limits: stage: 2 to 8 (more than 6 gives a warning); in one `stage`: 1 `command`, 1 `event`, 1 `view`; focal: up to 2.

Examples: [event-modeling.dd](../examples/event-modeling.dd)

### value-stream

The steps from an order to a delivery, and the waiting between them. The program adds the times.

```
value-stream "Title"
unit "text"
step "text" ["text"] work 10
wait 10 ["text"]
```

Necessary: 1 `unit`; at least 2 `step`.

Write a `wait` between two steps. The text says what waits, or why. All times have the same unit. A step with no `wait` after it starts immediately.

Limits: step: 2 to 14 (more than 8 gives a warning). The first and the last line of the flow is a step. There are no two `wait` lines one after the other. A time is not less than 0.

Examples: [value-stream.dd](../examples/value-stream.dd)

### trace

One request, and the operations that it waits for. The program finds the critical path.

```
trace "Title"
unit "text"
span "text" ["text"] from 10 to 10 [async]
  span "text" ["text"] from 10 to 10 [async]
```

Necessary: 1 `unit`; at least 2 `span`.

The second text is the service that does the operation. `async` is for an operation that nobody waits for. All times start from the same moment.

Limits: span: 2 to 30 (more than 16 gives a warning); levels: up to 7. There is one span at the top. A span is in the time of its parent, but an `async` span can end later.

Examples: [trace.dd](../examples/trace.dd)

### transit-map

Teams or subjects as lines of a metro map, with the stops where they meet.

```
transit-map "Title"
line "text" [focal ["why"]]
  stop id "text" [focal ["why"]]
  via stop-id
```

Necessary: at least 2 `line`; at least 3 `stop`.

The stops of a line are in the order of time or of the steps. `via` is a stop of a different line: the two lines meet there.

Limits: line: 2 to 6 (more than 5 gives a warning); stop: 3 to 28 (more than 18 gives a warning); focal: up to 2. All lines go in the same direction, so the stops cannot make a loop. A line stops at a place one time only, and has 2 stops or more.

Examples: [transit-map.dd](../examples/transit-map.dd)

### train-graph

Trains, buses or ships on one route, and where they meet.

```
train-graph "Title"
unit "text"
station id "text" at 10
train "text" [focal ["why"]]
  stop station-id 08:15 [08:15]
```

Necessary: 1 `unit`; at least 2 `station`; at least 1 `train`.

`at` is the distance from the start of the route. A `stop` has the time of arrival and of departure, or one time if the train does not wait. If a train goes over midnight, write the day in all times: 2027-01-15T23:50.

Limits: station: 2 to 16 (more than 10 gives a warning); train: 1 to 20 (more than 10 gives a warning); focal: up to 1. Two stations are not at the same distance. The times of a train go forward, and a train has 2 stops or more. All times have a day, or none has.

Examples: [train-graph.dd](../examples/train-graph.dd)

### recipe

What you need, and what you do with it, in one table. The program finds the shortest time.

```
recipe "Title"
serves 10
before "text"
item id "text" ["text"]
step id "text" id id ... [minutes 10] [focal ["why"]]
```

Necessary: at least 2 `item`; at least 1 `step`.

A step uses items and the results of earlier steps. It is also good for other work that puts parts together. If you use an item two times, write two items, each with its quantity.

Limits: serves: up to 1; "before" lines: up to 4; item: 2 to 24 (more than 14 gives a warning); step: 1 to 14 (more than 10 gives a warning); focal: up to 1. Each item and each result goes into one step, which is after it. Only the last step has a result that no step uses. All steps have `minutes`, or none has.

Examples: [recipe.dd](../examples/recipe.dd)

### roadmap

What each team does in each period, and what must be complete first.

```
roadmap "Title"
columns "text" "text" ...
stream "text"
  item id "text" from "text" [to "text"] [after item-id] [focal ["why"]]
goal "text" in "text"
```

Necessary: 1 `columns`; at least 1 `stream`; at least 2 `item`.

`columns` are the periods, such as "Q1 2027". An item starts in the period `from` and ends in the period `to`. Leave out `to` if it needs one period. `after` is an item that must be complete before this one. A `goal` is at the end of its period. For exact days, use `gantt`.

Limits: stream: 1 to 7 (more than 5 gives a warning); names in `columns`: 3 to 12; item: 2 to 24 (more than 14 gives a warning); goal: up to 5 (more than 3 gives a warning); focal: up to 1. `from`, `to` and `in` are names from `columns`, and two columns cannot have the same name. An item starts after the period in which its `after` item ends.

Examples: [roadmap.dd](../examples/roadmap.dd)

## Blocks and boards

### kanban

Work by state.

```
kanban "Title"
column "text" [limit 10]
  card "text" ["text"] [blocked] [waiting] [done]
  more 10
```

Necessary: at least 2 `column`; at least 1 `card`.

`limit` is the largest permitted number of cards. The second text of a card is its number, its owner or a reason. `more 9` means nine more cards that are not shown. They count for `limit`. If there are more cards than the limit, the drawing shows it. A card has one state at most.

Limits: column: 2 to 6 (more than 5 gives a warning); card: 1 to 24 (more than 12 gives a warning); in one `column`: up to 7 `card` (more than 4 gives a warning).

Examples: [kanban.dd](../examples/kanban.dd)

### journey

What a person does and feels.

```
journey "Title"
persona "text"
stage "text" feeling high|good|neutral|poor|low [mood "text"]
  action|touchpoint|note|pain|need "text"
```

Necessary: 1 `persona`; at least 3 `stage`.

`feeling` is the height of the curve: `high` is happy, `good` is satisfied, `poor` is a little annoyed, and `low` is very unhappy. `mood` is the word at that point, such as `feeling poor mood "A little annoyed"`. `pain` names the problem, and `need` says what must change, such as `need "Show the price first"`. `note` is an observation about the stage. A stage has one line or more in it.

Limits: stage: 3 to 8 (more than 6 gives a warning); pain: up to 2; need: up to 3; in one `stage`: 1 `action`, 1 `touchpoint`, 1 `note`, 1 `need`.

Examples: [journey.dd](../examples/journey.dd)

### service-blueprint

What the customer sees, and what is behind it.

```
service-blueprint "Title"
stage "text"
  evidence|customer|frontstage|backstage|support "text" ["text"] [focal ["why"]]
```

Necessary: at least 4 `stage`.

A stage needs only the lines that it has: an empty cell shows as a dash. `frontstage`: what the customer sees from us. `backstage`: our hidden work. `support`: other systems or teams that help. `evidence`: things the customer gets, such as an email. Use the second text for a time or a system. If a stage has only one line, put it in the stage before or after it. Leave out `evidence` if only one stage has it.

Limits: stage: 4 to 7 (more than 6 gives a warning); focal: up to 1. `customer`, `frontstage` and `backstage` must each be in one stage or more.

Examples: [service-blueprint.dd](../examples/service-blueprint.dd)

### story-map

User stories by activity and release.

```
story-map "Title"
release id "text"
activity "text"
  step "text"
  story "text" ["text"] in release-id [risk]
```

Necessary: at least 1 `release`; at least 1 `activity`; at least 1 `story`.

Under an activity, write its steps first. The stories below belong to the activity, not to a step. The first `release` is the first one to build. `risk` marks the story that can stop the release.

Limits: release: 1 to 3; activity: 1 to 7 (more than 5 gives a warning); story: 1 to 24 (more than 12 gives a warning); in one `activity`: up to 2 `step`. One release can have up to 10 stories (more than 4 gives a warning). One story can have `risk`.

Examples: [story-map.dd](../examples/story-map.dd)

### requirement-traceability

Requirements, their design and their tests. A missing link shows as a gap.

```
requirement-traceability "Title"
requirement "text" "text" [source "text"] [citation "text"] [focal ["why"]]
  satisfied|verified "text" "text"
```

Necessary: at least 1 `requirement`.

Leave out `satisfied` or `verified` if there is none: the empty place becomes a red "gap" by itself, so `focal` is not necessary for it. `source` is where the requirement comes from. Leave it out if you do not know it.

Limits: requirement: 1 to 10 (more than 6 gives a warning); in one `requirement`: 1 `satisfied`, 1 `verified`; focal: up to 1.

Examples: [requirement-traceability.dd](../examples/requirement-traceability.dd)

### dp-security-matrix

Which role has which access.

```
dp-security-matrix "Title"
role id "text" ["text"]
component "text" ["text"]
  access role-id full|rw|read|none ["text"] [focal ["why"]]
```

Necessary: at least 2 `role`; at least 2 `component`.

Each component needs one line for each role. `rw` is read and write. The second text replaces the usual word in the cell.

Limits: role: 2 to 8 (more than 6 gives a warning); component: 2 to 20 (more than 12 gives a warning); focal: up to 1.

Examples: [dp-security-matrix.dd](../examples/dp-security-matrix.dd)

### layers

Layers from top to bottom.

```
layers "Title"
axis|unit "text"
layer "text" ["text"] [tag "text"] [size 10] [focal ["why"]]
```

Necessary: at least 3 `layer`.

The first `layer` line is the top one. `axis` is what increases from the bottom to the top, such as `axis "Closer to the user"`. `size` is the thickness or the quantity of a layer, and `unit` is its unit: `unit "cm"`, `layer "Concrete" size 20`. Then the heights are to scale. Leave out `size` if the layers have no thickness, such as layers of software.

Limits: layer: 3 to 9 (more than 6 gives a warning); axis: up to 1; unit: up to 1; focal: up to 1.

Examples: [layers.dd](../examples/layers.dd)

### fishbone

The causes of one effect.

```
fishbone "Title"
effect "text"
category "text" [focal ["why"]]
  cause "text" [focal ["why"]]
```

Necessary: 1 `effect`; at least 2 `category`.

Each category has one cause or more.

Limits: category: 2 to 8 (more than 6 gives a warning); in one `category`: up to 5 `cause` (more than 3 gives a warning); focal: up to 1.

Examples: [fishbone.dd](../examples/fishbone.dd)

### packet-structure

The bit fields of a header.

```
packet-structure "Title"
bits 10
source "text"
field "text" 10 [focal ["why"]]
```

Necessary: 1 `bits`; at least 1 `field`.

`bits` is the width of one row, not the total length. A 32-bit header with one more 32-bit field has `bits 32` and two rows. Write the fields in order. They must fill each row. `source` tells where the format comes from. Leave it out if you do not know it.

Limits: source: up to 1; field: 1 to 20 (more than 9 gives a warning); focal: up to 1. `bits` is 8, 16, 32 or 64. There can be 10 rows.

Examples: [packet-structure.dd](../examples/packet-structure.dd)

### raci

Who does each task, who answers for it, who gives advice and who is told.

```
raci "Title"
role id "text" ["text"]
task "text" [focal ["why"]]
  responsible|accountable|consulted|informed id id ...
```

Necessary: at least 2 `role`; at least 2 `task`.

`responsible`: does the work. `accountable`: answers for the result, exactly one role for each task. `consulted`: gives advice before. `informed`: is told after. The same role can be `responsible` and `accountable`. The second text of a role is the name of the person or the team. Each task has one `responsible` role or more.

Limits: role: 2 to 8 (more than 7 gives a warning); task: 2 to 20 (more than 12 gives a warning); focal: up to 1.

Examples: [raci.dd](../examples/raci.dd)

### comparison

Options, compared on some criteria. The marks are from 0 to 4 quarters.

```
comparison "Title"
option "text" ["text"] [focal ["why"]]
criterion "text" ["text"] 10 20 ... [weight 3]
```

Necessary: at least 2 `option`; at least 2 `criterion`.

Each criterion has one number for each option, in the order of the `option` lines. 4 is always good for the reader, so write "Low cost" and not "Cost". Put `focal` on the option that you choose. `weight` says how important a criterion is. The program then calculates a total for each option, from 0 to 4.

Limits: option: 2 to 6; criteria: 2 to 16 (more than 10 gives a warning); focal: up to 1. The numbers are whole. `weight` is more than 0. Write it for all criteria or for none.

Examples: [comparison.dd](../examples/comparison.dd)

### decision-table

Rules that give one result for each case. The program finds overlaps and gaps.

```
decision-table "Title"
input "text" "text" "text" ...
range "text"
output "text"
rule "text" "text" ... gives "text" [focal ["why"]]
otherwise "text"
```

Necessary: at least 1 of `input`, `range`; 1 `output`; at least 2 `rule`.

`input` has a list of values, and `range` is a number. A rule has one text for each of them, in the same order. Use "-" if the value is not important. For a number, write "< 500", "<= 500", "> 500", ">= 500", "500" or "500 to 1000". In "500 to 1000", 500 is included and 1000 is not. `otherwise` is the result of all cases that have no rule.

Limits: inputs: 1 to 6 (more than 4 gives a warning); rule: 2 to 24 (more than 12 gives a warning); otherwise: up to 1; focal: up to 1. Only one rule is true in each case. Each case has a rule, or there is an `otherwise` line.

Examples: [decision-table.dd](../examples/decision-table.dd)

## Hierarchy and sets

### tree

A hierarchy. The indent shows the parent.

```
tree "Title"
node "text" ["text"] [focal ["why"]]
  node "text" ["text"] [focal ["why"]]
```

Necessary: at least 2 `node`.

Limits: node: 2 or more; levels: up to 5; items below one item: up to 8; focal: up to 1. One node is at the top.

Examples: [tree.dd](../examples/tree.dd)

### org-chart

Who is responsible for what.

```
org-chart "Title"
team "text" ["text"] [scope "text"] [focal ["why"]]
  team "text" ["text"] [scope "text"] [focal ["why"]]
  person "text" ["text"] [scope "text"] [focal ["why"]]
    team "text" ["text"] [scope "text"] [focal ["why"]]
    person "text" ["text"] [scope "text"] [focal ["why"]]
    gap|gate "text" ["text"] [scope "text"] [focal ["why"]]
  gap|gate "text" ["text"] [scope "text"] [focal ["why"]]
person "text" ["text"] [scope "text"] [focal ["why"]]
gap|gate "text" ["text"] [scope "text"] [focal ["why"]]
note "text"
```

Necessary: at least 2 of `team`, `person`, `gap`, `gate`.

`gap` is a responsibility that nobody has. `gate` is a group or a person that must approve something, such as a board. `scope` is what a team or a person decides. Teams and people can be below a team or a person.

Limits: nodes: 2 to 24 (more than 12 gives a warning); note: up to 2; levels: up to 5; items below one item: up to 8; focal: up to 1. One item is at the top.

Examples: [org-chart.dd](../examples/org-chart.dd)

### nested

One thing in another thing.

```
nested "Title"
level "text" ["text"] [focal ["why"]]
  level "text" ["text"] [focal ["why"]]
```

Necessary: at least 2 `level`.

Limits: level: 2 or more; levels: up to 6; focal: up to 1. One level is at the top.

Examples: [nested.dd](../examples/nested.dd)

### venn

What two or three sets have in common.

```
venn "Title"
set id "text" ["text"] [size 10]
overlap id id ... "text" [focal ["why"]]
```

Necessary: at least 2 `set`.

`overlap a b "text"` names the area that these sets have in common. `size` is the number of members, and the area of the circle shows it. Write it for all sets or for none.

Limits: set: 2 to 3; focal: up to 1. An overlap has 2 or 3 different sets.

Examples: [venn.dd](../examples/venn.dd)

### pyramid

Levels, with the most important at the top.

```
pyramid "Title"
axis "text"
layer "text" ["text"] [focal ["why"]]
```

Necessary: at least 3 `layer`.

The first `layer` line is the top one. `axis` is what increases from the bottom to the top.

Limits: layer: 3 to 8 (more than 6 gives a warning); focal: up to 1.

Examples: [pyramid.dd](../examples/pyramid.dd)

### funnel

How many are left after each stage.

```
funnel "Title"
unit "text"
stage "text" 10 [focal ["why"]]
```

Necessary: 1 `unit`; at least 3 `stage`.

Limits: stage: 3 to 9 (more than 6 gives a warning); focal: up to 1. A stage cannot be more than the stage before it.

Examples: [funnel.dd](../examples/funnel.dd)

### capability-map

What an organisation must be able to do, in groups. All capabilities have the same size.

```
capability-map "Title"
scale "text" 5
group "text" [focal ["why"]]
  group "text" [focal ["why"]]
  capability "text" [level 3] [focal ["why"]]
capability "text" [level 3] [focal ["why"]]
```

Necessary: at least 3 `capability`.

A capability is a thing, not a task: "Credit scoring", not "Score the credit". `scale "Maturity" 5` gives each capability a level from 0 to 5. Leave out `level` if you do not know it.

Limits: scale: up to 1; capabilities: 3 to 60; focal: up to 2. The scale ends at 2, 3, 4 or 5. Groups can have 3 levels.

Examples: [capability-map.dd](../examples/capability-map.dd)

### mindmap

Ideas around one subject.

```
mindmap "Title"
centre "text"
branch "text" [focal ["why"]]
  branch "text" [focal ["why"]]
```

Necessary: 1 `centre`; at least 2 `branch`.

The order of the branches is clockwise from the top right. Write one to three words for each branch.

Limits: branches: 2 to 40; levels: up to 4; items below one item: up to 8; focal: up to 1. There are 2 to 8 main branches, which have no indent.

Examples: [mindmap.dd](../examples/mindmap.dd)

### decision-tree

Options with uncertain results. The program calculates the expected values and marks the best option.

```
decision-tree "Title"
unit "text"
decision "text"
  option "text" [cost 10]
    outcome "text" p 0.4 value 10
```

Necessary: 1 `unit`; 1 `decision`; at least 2 `option`; at least 2 `outcome`.

`p` is the probability, from 0 to 1, and `value` is the result in the unit. Write a loss as a negative number. `cost` is what the option costs in each case, and the program subtracts it. The values are facts: do not invent them.

Limits: option: 2 to 5; outcome: 2 to 15; in one `option`: up to 4 `outcome`. The probabilities below one option add up to 1. There is one level of options: a decision cannot be below an outcome.

Examples: [decision-tree.dd](../examples/decision-tree.dd)

### file-tree

Folders and files, with a comment for each one.

```
file-tree "Title"
folder "text" ["text"] [new] [changed] [removed] [focal ["why"]]
  folder "text" ["text"] [new] [changed] [removed] [focal ["why"]]
  file "text" ["text"] [new] [changed] [removed] [focal ["why"]]
file "text" ["text"] [new] [changed] [removed] [focal ["why"]]
```

Necessary: at least 2 of `folder`, `file`.

Write the names without a "/" at the end. `new`, `changed` and `removed` show the plan for a change.

Limits: items: 2 to 60 (more than 30 gives a warning); levels: up to 7; focal: up to 1. An item has only one of `new`, `changed` and `removed`.

Examples: [file-tree.dd](../examples/file-tree.dd)

### driver-tree

A number, and the numbers that it comes from. The program calculates the parents.

```
driver-tree "Title"
driver "text" ["text"] [now 10] [before 10] [sum] [product] [minus] [focal ["why"]]
  driver "text" ["text"] [now 10] [before 10] [sum] [product] [minus] [focal ["why"]]
```

Necessary: at least 2 `driver`.

The second text is the unit. Give values only to the drivers that have no parts. In a `sum`, a part with `minus` is subtracted. In a `product`, a part with the unit "%" is a percentage. Leave out all values to show only the structure. The values are facts: do not invent them.

Limits: driver: 2 to 20 (more than 12 gives a warning); levels: up to 5; items below one item: up to 6; focal: up to 1. A driver with parts has `sum` or `product`, and no value of its own. All drivers with no parts have `now`, or none has. The same rule is true for `before`. `minus` is only for a part of a `sum`.

Examples: [driver-tree.dd](../examples/driver-tree.dd)

### issue-tree

A question, the smaller questions in it, and how to answer them.

```
issue-tree "Title"
issue "text" ["text"] [owner "text"] [yes] [no] [focal ["why"]]
  issue "text" ["text"] [owner "text"] [yes] [no] [focal ["why"]]
```

Necessary: at least 3 `issue`.

The second text says how to find the answer, and `owner` is who does it. Add `yes` or `no` when you know the answer. The program finds the answers above: "yes" if one smaller question is yes, "no" if all are no. So write each question in the same direction: "Does freight cost more?".

Limits: questions: 3 to 26 (more than 16 gives a warning); levels: up to 4; items below one item: up to 6; focal: up to 1. One question is at the top. Only a question with no smaller questions has a second text, `owner`, `yes` or `no`.

Examples: [issue-tree.dd](../examples/issue-tree.dd)

## Charts

### bar

One value, or two values, for each category.

```
bar "Title"
unit "text"
columns "text" "text" ...
bar "text" 10 20 ... [focal ["why"]]
growth|difference "text" to "text"
limit 10 "text"
```

Necessary: 1 `unit`; at least 2 `bar`.

For two values, write their names in `columns`, such as `columns "2025" "2026"`. For one value, leave out `columns`. `growth "2021" to "2026"` draws an arrow with the growth: for each year, if the names are years. `difference "2025" to "2026"` shows the difference between two bars. With two values, both use the last one. `limit 95 "Target"` draws a line across the chart, for a target or an average.

Limits: bar: 2 to 12 (more than 8 gives a warning); names in `columns`: 2; growth: up to 1; difference: up to 1; limit: up to 2; focal: up to 1. Each line has one number for each name in `columns`, in the same order. A value cannot be less than 0. The two names after `growth` or `difference` are from `bar` lines, and the first one is before the second one.

Examples: [bar.dd](../examples/bar.dd), [bar-grouped.dd](../examples/bar-grouped.dd)

### stacked-bar

A total and its parts, for each category.

```
stacked-bar "Title"
unit "text"
columns "text" "text" ...
bar "text" 10 20 ...
share
growth|difference "text" to "text"
```

Necessary: 1 `unit`; 1 `columns`; at least 2 `bar`.

Each bar has one number for each column, in the order of `columns`. `share` makes all bars the same height, so that the reader compares the percentages. `growth "2021" to "2026"` draws an arrow with the growth: for each year, if the names are years. `difference "2025" to "2026"` shows the difference between two bars. Both use the totals.

Limits: bar: 2 to 14 (more than 8 gives a warning); names in `columns`: 2 to 5; share: up to 1; growth: up to 1; difference: up to 1. Each line has one number for each name in `columns`, in the same order. A value cannot be less than 0. With `share`, each bar has a total of more than 0, and there is no `growth` or `difference`. The two names after `growth` or `difference` are from `bar` lines, and the first one is before the second one.

Examples: [stacked-bar.dd](../examples/stacked-bar.dd)

### dumbbell

The distance between two values.

```
dumbbell "Title"
unit "text"
columns "text" "text" ...
row "text" 10 20 ...
```

Necessary: 1 `unit`; 1 `columns`; at least 4 `row`.

Limits: row: 4 to 16 (more than 8 gives a warning); names in `columns`: 2. Each line has one number for each name in `columns`, in the same order.

Examples: [dumbbell.dd](../examples/dumbbell.dd)

### waterfall

How a start total becomes an end total.

```
waterfall "Title"
unit "text"
total|subtotal "text" 10
change "text" +10 [focal ["why"]]
difference "text" to "text"
```

Necessary: 1 `unit`; at least 3 of `total`, `subtotal`, `change`.

The first and the last lines are `total`. A `change` has a sign, such as `+12` or `-3`. A `subtotal` or a `total` must be equal to the sum of the lines before it. `difference "2025" to "2026"` shows the change from one total to a later one.

Limits: bars: 3 to 14 (more than 8 gives a warning); subtotal: up to 3 (more than 1 gives a warning); difference: up to 1; focal: up to 1. The two names after `difference` are from `total` or `subtotal` lines, and the first one is before the second one.

Examples: [waterfall.dd](../examples/waterfall.dd)

### line

A trend.

```
line "Title"
unit "text"
columns "text" "text" ...
series "text" 10 20 ... [focal ["why"]]
growth "text" to "text"
limit 10 "text"
```

Necessary: 1 `unit`; 1 `columns`; at least 1 `series`.

`growth "2021" to "2026"` writes the growth beside the name of the focal series: for each year, if the names are years. `limit 95 "Target"` draws a line across the chart, for a target or an average.

Limits: series: 1 to 5; names in `columns`: 4 to 12; growth: up to 1; limit: up to 2; focal: up to 1. Each line has one number for each name in `columns`, in the same order. The two names after `growth` are from `columns`, and the first one is before the second one. `growth` needs a focal series, or only one series.

Examples: [line.dd](../examples/line.dd)

### slopegraph

The change between two states.

```
slopegraph "Title"
unit "text"
columns "text" "text" ...
series "text" 10 20 ... [focal ["why"]]
```

Necessary: 1 `unit`; 1 `columns`; at least 4 `series`.

Limits: series: 4 to 14 (more than 10 gives a warning); names in `columns`: 2; focal: up to 1. Each line has one number for each name in `columns`, in the same order.

Examples: [slopegraph.dd](../examples/slopegraph.dd)

### ridgeline

One distribution for each series.

```
ridgeline "Title"
unit "text"
x "text"
columns "text" "text" ...
series "text" 10 20 ... [focal ["why"]]
```

Necessary: 1 `unit`; 1 `columns`; at least 3 `series`.

`columns` are the classes of the distribution, from low to high, such as "0" "10" "20" for the start of each class. The numbers are how many are in each class. `x` is what the classes measure, with the unit, and `unit` is what the numbers count.

Limits: x: up to 1; names in `columns`: 8 to 40; series: 3 to 12; focal: up to 1. Each line has one number for each name in `columns`, in the same order. A value cannot be less than 0.

Examples: [ridgeline.dd](../examples/ridgeline.dd)

### streamgraph

A total and its parts, over many periods.

```
streamgraph "Title"
unit "text"
columns "text" "text" ...
series "text" 10 20 ... [focal ["why"]]
```

Necessary: 1 `unit`; 1 `columns`; at least 2 `series`.

Limits: series: 2 to 6; names in `columns`: 3 to 24; focal: up to 1. Each line has one number for each name in `columns`, in the same order. A value cannot be less than 0.

Examples: [streamgraph.dd](../examples/streamgraph.dd)

### bump

Changes of rank.

```
bump "Title"
columns "text" "text" ...
series "text" 10 20 ... [focal ["why"]]
```

Necessary: 1 `columns`; at least 3 `series`.

The numbers are ranks. 1 is the first place. In each column, use each rank from 1 to the number of series one time, so there are no equal ranks.

Limits: series: 3 to 12 (more than 8 gives a warning); names in `columns`: 3 to 6; focal: up to 1. Each line has one number for each name in `columns`, in the same order.

Examples: [bump.dd](../examples/bump.dd)

### heatmap

A value for each row and column.

```
heatmap "Title"
unit "text"
columns "text" "text" ...
row "text" 10 20 ... [focal "text" ["why"]]
```

Necessary: 1 `unit`; 1 `columns`; at least 2 `row`.

`focal "Tue"` at the end of a row marks one cell: this row, in the column "Tue". A reason can follow: `focal "Tue" "The new release"`.

Limits: row: 2 to 14 (more than 7 gives a warning); names in `columns`: 3 to 8. Each line has one number for each name in `columns`, in the same order. There can be one focal cell.

Examples: [heatmap.dd](../examples/heatmap.dd)

### scatter

Two values for each item.

```
scatter "Title"
x "text"
y "text"
trend
point "text" x 10 y 10 [focal ["why"]]
```

Necessary: 1 `x`; 1 `y`; at least 3 `point`.

`trend` draws the straight line that fits the points, without the focal point. The program calculates how far the focal point is above or below it. Use it if the question is which item is not usual.

Limits: trend: up to 1; point: 3 to 45 (more than 30 gives a warning); focal: up to 1.

Examples: [scatter.dd](../examples/scatter.dd)

### bubble

Three values for each item.

```
bubble "Title"
x "text"
y "text"
size "text"
point "text" x 10 y 10 size 10 [focal ["why"]]
```

Necessary: 1 `x`; 1 `y`; 1 `size`; at least 3 `point`.

`size` is drawn as the area of the bubble, not its width.

Limits: point: 3 to 20 (more than 15 gives a warning); focal: up to 1. A size is more than 0.

Examples: [bubble.dd](../examples/bubble.dd)

### beeswarm

One dot for each measured value.

```
beeswarm "Title"
unit "text"
values 10 20 ...
point "text" 10 [focal ["why"]]
```

Necessary: 1 `unit`.

Write all usual values in `values`. A `point` is one more value, with a name. Do not write its number in `values` too.

Limits: point: up to 6; focal: up to 1. There are 20 to 300 values, points included.

Examples: [beeswarm.dd](../examples/beeswarm.dd)

### box-plot

The spread of some groups.

```
box-plot "Title"
unit "text"
box "text" low 10 q1 10 median 10 q3 10 high 10 [focal ["why"]]
  outliers 10 20 ...
```

Necessary: 1 `unit`; at least 2 `box`.

`low` and `high` are the ends of the lines, without the outliers. An outlier is less than `low` or more than `high`.

Limits: box: 2 to 14 (more than 8 gives a warning); focal: up to 1. `low`, `q1`, `median`, `q3` and `high` must increase, but two of them can be equal.

Examples: [box-plot.dd](../examples/box-plot.dd)

### treemap

The parts of a total, by area.

```
treemap "Title"
unit "text"
part "text" 10 [focal ["why"]]
```

Necessary: 1 `unit`; at least 3 `part`.

Limits: part: 3 to 10 (more than 8 gives a warning); focal: up to 1. A part must be more than 0.01% of the total.

Examples: [treemap.dd](../examples/treemap.dd)

### marimekko

A total that is divided in two ways.

```
marimekko "Title"
unit "text"
columns "text" "text" ...
group "text" 10 20 ... [focal "text" ["why"]]
```

Necessary: 1 `unit`; 1 `columns`; at least 3 `group`.

`focal "macOS"` at the end of a group marks one cell: this group, in the column "macOS". A reason can follow: `focal "macOS" "Slow builds"`. The width of a group is its share of the total. The parts in it are the `columns`, from the numbers of that group.

Limits: group: 3 to 8; names in `columns`: 2 to 5. Each line has one number for each name in `columns`, in the same order. A value cannot be less than 0. There can be one focal cell.

Examples: [marimekko.dd](../examples/marimekko.dd)

### radar

Items with a score for each criterion.

```
radar "Title"
scale 10
columns "text" "text" ...
series "text" 10 20 ... [focal ["why"]]
```

Necessary: 1 `scale`; 1 `columns`; at least 1 `series`.

Write 3 to 8 criteria in `columns`. 6 or fewer are easier to read. `scale` is the highest score.

Limits: series: 1 to 5; names in `columns`: 3 to 8; focal: up to 1. Each line has one number for each name in `columns`, in the same order. Each value is from 0 to the scale.

Examples: [radar.dd](../examples/radar.dd)

### polar

One value for each category of a cycle.

```
polar "Title"
unit "text"
scale 10
ray "text" 10 [focal ["why"]]
```

Necessary: 1 `unit`; 1 `scale`; at least 4 `ray`.

`scale` is the value at the outer circle.

Limits: ray: 4 to 12 (more than 8 gives a warning); focal: up to 1. Each value is from 0 to the scale.

Examples: [polar.dd](../examples/polar.dd)

### unit-grid

A count out of 100.

```
unit-grid "Title"
unit "text"
filled 10 "text" [focal 10 ["why"]]
part 10 "text" [focal ["why"]]
```

Necessary: 1 `unit`; 1 `filled`.

The grid always has 100 squares, so `filled` is a whole number from 0 to 100. If the total is not 100, give the percentage. `part` is a part of the filled squares, such as `filled 37 "Have a bicycle"` and `part 9 "Also have a car" focal`. `focal 3` on the `filled` line marks one square, number 3.

Limits: part: up to 1; focal: up to 1. `part` is less than `filled`. Use `part` or a focal square, not both.

Examples: [unit-grid.dd](../examples/unit-grid.dd)

### tornado

Which uncertain factor changes the result the most. The program sorts the factors.

```
tornado "Title"
unit "text"
base 10
factor "text" low 10 high 10 [from "text"] [to "text"] [focal ["why"]]
```

Necessary: 1 `unit`; 1 `base`; at least 2 `factor`.

`low` and `high` are the lowest and the highest result if only this factor changes. `from` is the value of the factor that gives `low`, and `to` is the one that gives `high`.

Limits: factor: 2 to 16 (more than 10 gives a warning); focal: up to 1. `low` is less than `high`, and the base is between them.

Examples: [tornado.dd](../examples/tornado.dd)

### calendar

One number for each day, in weeks.

```
calendar "Title"
unit "text"
week 2027-01-15 10 20 ...
marker "text" 2027-01-15
```

Necessary: 1 `unit`; at least 2 `week`.

A `week` line has the date of its Monday, and the numbers from Monday to Sunday. Only the last week can have fewer numbers. A week that you leave out is empty.

Limits: week: 2 to 54; marker: up to 8 (more than 4 gives a warning). The weeks are in the order of time. A number is not less than 0. A marker is on a day that has a number.

Examples: [calendar.dd](../examples/calendar.dd)

### scorecard

Some measures: the trend, the value now, the change and the target.

```
scorecard "Title"
columns "text" "text" ...
group "text"
  measure "text" "text" 10 20 ... target 10 [less] [focal ["why"]]
```

Necessary: 1 `columns`; at least 1 `group`; at least 2 `measure`.

The numbers of a `measure` are in the order of `columns`, and the last one is now. The drawing shows the names of the first and the last column. The second text is the unit. Add `less` if a small number is good, such as for cost or for time. The program finds which targets are reached. `focal` marks the measure to talk about.

Limits: group: 1 to 6 (more than 4 gives a warning); names in `columns`: 2 to 12; measure: 2 to 16 (more than 10 gives a warning); focal: up to 1. Each measure has one number for each column.

Examples: [scorecard.dd](../examples/scorecard.dd)

### combo

A quantity as columns, and a rate as a line above them, such as revenue and margin.

```
combo "Title"
columns "text" "text" ...
bars "text" "text" 10 20 ...
line "text" "text" 10 20 ...
growth "text" to "text"
```

Necessary: 1 `columns`; 1 `bars`; 1 `line`.

The second text is the unit. The two have different units, so each one has its own space. `growth "2021" to "2026"` draws an arrow with the growth of the columns: for each year, if the names are years.

Limits: growth: up to 1; names in `columns`: 3 to 14. The two have one number for each column. The two names after `growth` are from `columns`, and the first one is before the second one.

Examples: [combo.dd](../examples/combo.dd)

### forecast

What occurred, and three possible futures: base, low and high.

```
forecast "Title"
unit "text"
columns "text" "text" ...
actual 10 20 ...
base 10 20 ...
low "text" 10 20 ...
high "text" 10 20 ...
target 10 "text"
```

Necessary: 1 `unit`; 1 `columns`; 1 `actual`; 1 `base`; 1 `low`; 1 `high`.

`actual` has the numbers of the first columns, and `base` has the others. The text of `low` and `high` says what must happen for it, such as "No new market". `target` is optional: the program finds when each forecast reaches it.

Limits: target: up to 1; names in `columns`: 4 to 20. The numbers of `actual` and `base` together are as many as the columns. `actual` has 2 numbers or more. `low` and `high` have as many numbers as `base`, and `base` is between them.

Examples: [forecast.dd](../examples/forecast.dd)

### cost-curve

Options from cheap to expensive, and which ones the target needs.

```
cost-curve "Title"
unit "text"
size "text"
target 10 "text"
option "text" cost 10 size 10 [focal ["why"]]
```

Necessary: 1 `unit`; 1 `size`; at least 3 `option`.

`unit` is the unit of the cost, and `size` is what the options give, with its unit. An option with a cost below 0 saves money. The program sorts the options and calculates the average cost at the target. Leave out `target` if there is none.

Limits: target: up to 1; option: 3 to 18 (more than 12 gives a warning); focal: up to 1. A size is more than 0, and the target too.

Examples: [cost-curve.dd](../examples/cost-curve.dd)

### range

Ranges of values from different methods, on one scale. The program finds the part that all of them have.

```
range "Title"
unit "text"
at 10 "text"
range "text" ["text"] 10 to 10 [mid 10] [focal ["why"]]
```

Necessary: 1 `unit`; at least 2 `range`.

The second text says how you calculated the range. `mid` is the usual value, such as the median. `at` is one value to compare with the ranges, such as an offer.

Limits: at: up to 1; range: 2 to 12 (more than 8 gives a warning); focal: up to 1. A range goes from a small to a larger number, and `mid` is in it.

Examples: [range.dd](../examples/range.dd)

### survey

Answers on a scale of five, from no to yes.

```
survey "Title"
columns "text" "text" ...
question "text" 10 20 ... [focal ["why"]]
```

Necessary: 1 `columns`; at least 2 `question`.

`columns` are the five answers, from the most negative one to the most positive one. The third is neutral. The numbers are percentages or numbers of people. The program calculates the balance and sorts the questions by it.

Limits: question: 2 to 16 (more than 10 gives a warning); names in `columns`: 5; focal: up to 1. Each line has one number for each name in `columns`, in the same order. A value cannot be less than 0, and each question has one answer or more.

Examples: [survey.dd](../examples/survey.dd)

### pareto

Which few causes make most of the total. The program sorts the causes.

```
pareto "Title"
unit "text"
cause "text" 10
other "text" 10
```

Necessary: 1 `unit`; at least 3 `cause`.

`other` is the sum of the small causes, and it is always last. The program finds how many causes make 80% of the total.

Limits: cause: 3 to 15 (more than 10 gives a warning); other: up to 1. A value cannot be less than 0, and the total is more than 0.

Examples: [pareto.dd](../examples/pareto.dd)

## Positions and shapes

### quadrant

Items on two axes. Values are from 0 to 1.

```
quadrant "Title"
x "text" "text" ["text"]
y "text" "text" ["text"]
size "text"
grid 3
item "text" x 0.2 y 0.8 [size 40] [focal ["why"]]
```

Necessary: 1 `x`; 1 `y`; at least 2 `item`.

The first text of `x` is the left end, and the second is the right end. The first text of `y` is the bottom, and the second is the top. A third text is the name of the axis, such as "Effort". 0 is left or bottom, and 1 is right or top. `size` makes the area of a dot show a quantity, such as revenue: write it for all items or for none, and say what it is: `size "Revenue, DKK million"`. `grid 3` divides the space in nine squares.

Limits: item: 2 to 18 (more than 12 gives a warning); size: up to 1; grid: up to 1; focal: up to 1. A size is more than 0, and items with a size need the line `size`. The number after `grid` is 3.

Examples: [quadrant.dd](../examples/quadrant.dd)

### scenarios

Four possible futures on two axes.

```
scenarios "Title"
x "text" "text"
y "text" "text"
scenario top-left|top-right|bottom-left|bottom-right "text" ["text"] [focal ["why"]]
```

Necessary: 1 `x`; 1 `y`; 4 `scenario`.

The first text of `x` is the left end, and the second is the right end. The first text of `y` is the bottom, and the second is the top.

Limits: scenario: 4; focal: up to 1. Use each corner one time.

Examples: [scenarios.dd](../examples/scenarios.dd)

### exploded

The parts of one object, from bottom to top. Sizes are width, depth and height.

```
exploded "Title"
part "text" ["text"] size 10 10 10 [level 10] [corner 10] [round] [hollow] [focal ["why"]]
  detail "text" size 10 10 10 at 10 10 [round]
```

Necessary: at least 2 `part`.

The first `part` line is the bottom one. Parts with the same `level` are next to each other. Without `level`, each part has its own. `corner` is the radius of the corners, `round` makes a cylinder, and `hollow` makes an open box or a pipe. `detail` is a small thing on top of a part: `at` is the position of its corner on the part.

Limits: part: 2 to 7 (more than 5 gives a warning); focal: up to 1.

Examples: [exploded.dd](../examples/exploded.dd)

### axonometric-plan

A floor or a site. The positions are real positions, not layout.

```
axonometric-plan "Title"
unit "text"
plate 10 10
room "text" ["text"] at 10 10 size 10 10 [focal ["why"]]
  box|rack ["text"] at 10 10 size 10 10 [height 10]
building "text" ["text"] at 10 10 size 10 10 [height 10] [focal ["why"]]
box|rack ["text"] at 10 10 size 10 10 [height 10]
wall|road at 10 10 to 10 10
tree at 10 10
```

Necessary: 1 `plate`; at least 1 of `room`, `building`.

`at` is the back-left corner of the item, and `size` is its width and depth. All positions are from the back-left corner of the plate, also for a box in a room. For a wall or a road, `at` and `to` are two opposite corners. All numbers use the same unit. Leave out a `height` that you do not know. A `rack` is a shelf or a cabinet with boards, and a `box` is any other furniture.

Limits: rooms or buildings: 1 to 8; boxes: up to 40; focal: up to 1. All items are fully on the plate, also trees and roads. Boxes, buildings and walls cannot overlap. A wall or a road is long and straight.

Examples: [axonometric-plan.dd](../examples/axonometric-plan.dd)

### risk-matrix

Risks by likelihood and impact, now and after a measure.

```
risk-matrix "Title"
risk "text" likelihood 4 impact 5 [focal ["why"]]
  after likelihood 2 impact 3
```

Necessary: at least 2 `risk`.

1 is low and 5 is high. `after` says where the risk is when the measure is complete: `  after likelihood 2 impact 3`. Leave it out if there is no measure. The program calculates the score and sorts the risks.

Limits: risk: 2 to 16 (more than 10 gives a warning); in one `risk`: 1 `after`; focal: up to 1. `likelihood` and `impact` are whole numbers from 1 to 5. One square has 9 dots at most.

Examples: [risk-matrix.dd](../examples/risk-matrix.dd)

### maturity

How good some areas are now, and how good they must be.

```
maturity "Title"
columns "text" "text" ...
group "text"
  area "text" now 2 target 4 [peers 3] [focal ["why"]]
```

Necessary: 1 `columns`; at least 1 `group`; at least 2 `area`.

`columns` are the names of the levels, from the lowest one, which is level 1. A level can have a decimal, such as 2.5. `peers` is the level of other organisations. Leave it out if you do not know it. The program sorts the areas of a group by their gap.

Limits: group: 1 to 8 (more than 5 gives a warning); names in `columns`: 3 to 6; area: 2 to 20 (more than 12 gives a warning); focal: up to 1. Each level is from 1 to the number of columns. The target is not less than `now`.

Examples: [maturity.dd](../examples/maturity.dd)

### tech-radar

What to use, to try and to stop, by subject. The most important ring is in the centre.

```
tech-radar "Title"
rings "text" "text" ...
sector "text"
  item "text" ring "text" [in] [out] [new] [focal ["why"]]
```

Necessary: 1 `rings`; at least 2 `sector`; at least 3 `item`.

`rings` are the names of the rings, from the centre. `in` marks an item that moved to the centre since the last version, `out` one that moved away, and `new` one that was not there.

Limits: sector: 2 to 6 (more than 4 gives a warning); item: 3 to 40 (more than 24 gives a warning); in one `sector`: up to 12 `item` (more than 8 gives a warning); focal: up to 1. There are 3 to 5 rings with different names. `ring` is one of them. An item has one of `in`, `out` and `new`, or none.

Examples: [tech-radar.dd](../examples/tech-radar.dd)

### expectation-curve

New technologies or ideas, from the first hopes to normal use.

```
expectation-curve "Title"
item "text" phase trigger|peak|trough|slope|plateau years 10 [focal ["why"]]
```

Necessary: at least 3 `item`.

`trigger`: the first ideas. `peak`: people hope for too much. `trough`: they are disappointed. `slope`: they learn how to use it. `plateau`: it is usual. `years` is the time until normal use. Items of one phase are in the order of the lines. The phase is an opinion, so say in `about` whose it is.

Limits: item: 3 to 20 (more than 14 gives a warning); focal: up to 1. `years` cannot be less than 0.

Examples: [expectation-curve.dd](../examples/expectation-curve.dd)

