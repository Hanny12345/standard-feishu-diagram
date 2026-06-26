---
name: standard-feishu-diagram
description: Recommend, explain, generate, and validate standardized editable diagrams for Feishu/Lark whiteboards from user descriptions, source code, API notes, business rules, or system documentation. Use when the user asks what diagram they should use, asks what diagrams are available, asks for flowcharts, swimlane diagrams, sequence diagrams, interaction flows, data-flow diagrams, state-machine diagrams, system context diagrams, capability maps, feature overview diagrams, service dependency diagrams, ER diagrams, decision trees, architecture flow diagrams, or any professional diagram that should be standardized, reviewable, and editable in Feishu whiteboard. For supported relationship diagrams, use Feishu Mermaid import / bound connectors so connector endpoints attach to node objects; do not use SVG/raw for standard relationship diagrams unless explicitly requested.
---

# Standard Feishu Diagram

Use this skill to turn ambiguous prose, code, APIs, or business rules into a standard diagram with
clear semantics, then render it to Feishu/Lark whiteboard-editable shapes. The core discipline is:
choose the right diagram type, build a neutral Diagram Model, lint the model, render native shapes,
and verify the result visually before writing it to Feishu.

## Workflow

1. Understand the user's goal. Identify the question the diagram must answer.
2. If the user asks what to draw, asks what diagrams are available, or gives an ambiguous request,
   read `references/diagram-catalog.md` first. It is the taxonomy and coverage map. Reply with a
   concise recommendation:
   - recommended diagram type
   - why it fits the user's goal
   - one or two alternatives only if genuinely plausible
   - what information is needed next, or proceed if enough context exists
   Respect the catalog coverage status:
   - `supported-bound`: draw through a verified Feishu object-bound route
   - `supported-special`: explain the limitation before drawing
   - `supported-svg`: draw as editable Feishu SVG/raw shapes; connector binding is not the primary
     semantic contract
3. Choose the diagram type using `references/diagram-decision-tree.md` and `references/diagram-catalog.md`.
4. Read only the standard reference for the selected diagram type:
   - flowchart: `references/flowchart-standard.md`
   - swimlane: `references/swimlane-standard.md`
   - sequence: `references/sequence-standard.md`
   - data-flow: `references/data-flow-standard.md`
   - state-machine: `references/state-machine-standard.md`
   - system context / service dependency: `references/system-context-standard.md`
   - capability map / feature overview: `references/capability-map-standard.md`
   - ER diagram: `references/er-diagram-standard.md`
   - source-code extraction: `references/code-extraction.md`
5. Build a Diagram Model JSON using `references/diagram-model.md`.
6. Apply visual semantics from `references/visual-language.md`.
7. Create the Feishu diagram through the main entrypoint.

   For `flowchart` and `decision-tree`, this command defaults to Feishu Mermaid import and must
   verify object-bound connectors:
   ```bash
   node scripts/create-feishu-diagram.mjs path/to/diagram.json
   ```
   This lints the model and renders Mermaid for supported relationship diagrams. It does not write
   to Feishu by default.

   Only write after the target whiteboard is confirmed:
   ```bash
   node scripts/create-feishu-diagram.mjs path/to/diagram.json --write --overwrite --token <whiteboard-token>
   ```
   This writes to the target whiteboard, queries raw JSON, and fails if connectors are coordinate-only.

   Supported bound-connector diagram types: `flowchart`, `decision-tree`, `swimlane`, `data-flow`,
   `state-machine`, `system-context`, `service-dependency`, `capability-map`, `feature-overview`,
   `er`, `uml-use-case`, `uml-class`, `information-architecture`, `sitemap`, `mind-map`, and
   `org-chart`. Supported selection-level aliases: `user-critical-path` and `page-flow` normalize
   to `flowchart`; `interaction-flow` normalizes to `service-dependency`.

   Supported editable SVG/raw diagram types: `user-journey`, `information-architecture`, `sitemap`,
   `mind-map`, `org-chart`, `timeline`, `gantt`, `product-roadmap`, `matrix`, `priority-matrix`,
   `fishbone`, `uml-use-case`, `uml-class`, `uml-component`, and `uml-deployment`. Prefer the
   bound-connector route for `information-architecture`, `sitemap`, `mind-map`, `org-chart`,
   `uml-use-case`, and `uml-class` when the model has explicit nodes and edges; use SVG/raw only
   when the user prioritizes custom layout over connector association.

   Swimlane diagrams are a special standard-layout case: render them through PlantUML partition
   syntax via `scripts/render-feishu-plantuml.mjs`, not Mermaid subgraphs. Mermaid subgraphs can
   preserve connector binding but often produce non-standard floating clusters.

   Sequence diagrams are special: Feishu's Mermaid/PlantUML sequence imports render standard
   lifelines, but their message lines query back as coordinate-only connectors. If object-bound
   connectors are mandatory, convert the sequence into an `interaction flow` / `service-dependency`
   diagram with numbered edge labels instead of delivering a strict sequence diagram.

   For local environments where `@larksuite/whiteboard-cli` cannot be downloaded, use:
   ```bash
   node scripts/create-feishu-diagram.mjs path/to/diagram.json --svg-only
   ```
   You may force the bound connector route explicitly:
   ```bash
   node scripts/create-feishu-diagram.mjs path/to/diagram.json --bound-connectors
   ```
   Do not use `--svg-route` for standard flowcharts unless the user explicitly accepts visual-only
   coordinate connectors.
8. For local debugging only, validate the model:
   ```bash
   node scripts/lint-diagram-model.mjs path/to/diagram.json
   ```
9. For local debugging only, render a whiteboard-ready SVG:
   ```bash
   node scripts/render-feishu-svg.mjs path/to/diagram.json path/to/diagram.svg
   ```
10. Render and inspect a PNG preview when `@larksuite/whiteboard-cli` is available:
   ```bash
   npm install
   ./node_modules/.bin/whiteboard-cli -i path/to/diagram.svg -o path/to/diagram.png -f svg
   ```
11. Fix model or layout problems, rerun the main entrypoint, then deliver the Feishu result.
12. If the connector check reports coordinate-only connectors, do not claim the diagram has true
    object-bound connectors. Tell the user that the current SVG-to-whiteboard route made visual
    connectors only, then either keep it as an editable visual diagram or switch to a verified
    native-bound connector route.

## Feishu Integration

Always run the preflight before writing to Feishu:

```bash
bash scripts/preflight.sh
```

For Feishu whiteboard output, read `references/feishu-whiteboard-primitives.md`. The generated SVG
must use editable primitives: `rect`, `circle`, `ellipse`, `line`, `polyline`, `text`, and simple
marker arrows. Avoid gradients, filters, masks, opacity, paths for text, and decorative shapes that
will flatten into images.

Important: SVG connectors converted through `@larksuite/whiteboard-cli` may become coordinate-only
whiteboard connector objects. They look connected, but the endpoints may not be bound to node
objects in Feishu. For supported relationship diagrams, the main script defaults to Feishu's
Mermaid import path and verifies `attached_object` / `start_object` / `end_object` fields after
querying the whiteboard raw JSON. Always run the connector check before promising that moving a
shape will preserve its connector relationship.

Never deliver a standard Feishu relationship diagram if the connector check reports coordinate-only
or partially unbound connectors:

```bash
node scripts/check-whiteboard-connectors.mjs path/to/diagram.whiteboard.json
```

`--require-bound-connectors` is on by default for the bound connector route. Use `--svg-route` only
for explicit visual-only fallback.

When the user does not provide a target whiteboard token, create or ask for a target Feishu doc /
whiteboard according to the local `lark-cli` setup. Pass the target whiteboard token via
`--token`, or set `FEISHU_WHITEBOARD_TOKEN` / `WHITEBOARD_TOKEN` in the shell. Never commit tokens,
app secrets, cookies, or tenant-specific credentials into the skill. Do not print raw tokens in
chat, logs, summaries, or generated files.

## Quality Bar

Every diagram must pass these checks before delivery:

- The diagram has one clear purpose and a title that names the subject.
- The selected diagram type matches the user's actual question. If multiple diagram types are
  plausible, the recommendation was stated before drawing.
- Every node has a type with semantic meaning, not just a visual style.
- Every edge has a label that states an action, condition, data object, event, or dependency.
- Main flow is visually dominant; exception paths are visible but secondary.
- System boundaries, lanes, data stores, actors, or states are visually distinct when relevant.
- Non-flowchart SVG output uses native editable shapes and avoids unsupported Feishu whiteboard features.
- Flowcharts are readable at normal zoom: prefer vertical main path, right-side exceptions, and no
  ultra-wide railroad layouts.
- Relationship diagrams query back with `0` coordinate-only connectors and all connectors
  include endpoint binding fields such as `attached_object`, `start_object`, or `end_object`.
- If connector check fails, rerun through a different standard expression or report failure; do not
  deliver the diagram as standard-compliant.
- Strict sequence diagrams may fail the object-bound connector requirement in Feishu. Use a numbered
  interaction/service flow when connector binding is required.
- The final answer includes the Feishu link when written, plus a preview image or SVG path.

## Useful Scripts

- `scripts/preflight.sh`: Check Node, `lark-cli`, Feishu auth hints, and local `whiteboard-cli` availability.
- `scripts/create-feishu-diagram.mjs`: Main entrypoint. Lint, render, convert, optionally write to Feishu, and query preview.
- `scripts/check-whiteboard-connectors.mjs`: Inspect Feishu raw JSON and report coordinate-only connectors.
- `scripts/extract-code-diagram-model.mjs`: Scan a local codebase with file/depth/size limits and produce a service dependency Diagram Model.
- `scripts/lint-diagram-model.mjs`: Validate the Diagram Model and enforce standard diagram rules.
- `scripts/render-feishu-mermaid.mjs`: Render supported relationship Diagram Models to Mermaid for Feishu object-bound connectors.
- `scripts/render-feishu-plantuml.mjs`: Render standard swimlane Diagram Models to PlantUML partition syntax.
- `scripts/render-feishu-svg.mjs`: Render the Diagram Model to editable SVG primitives.
- `scripts/write-feishu-whiteboard.sh`: Convert SVG to whiteboard raw JSON and update a Feishu whiteboard token.

## User-Facing Recommendation Mode

When the user asks "应该画什么图", "你能画哪些图", "这个需求适合什么图", or similar:

1. Read `references/diagram-catalog.md`.
2. Answer in plain language, not internal jargon.
3. Keep each diagram explanation to one short sentence unless the user asks for details.
4. Recommend the smallest diagram set that answers the question. Do not overwhelm the user with a
   long catalog unless they explicitly ask for all supported diagrams.
5. If the user wants Feishu editability and connector binding, mention strict sequence diagrams as a
   special case: use numbered interaction flow when binding is more important than lifeline notation.
6. If the user asks about Gantt charts, product roadmaps, matrices, mind maps, UML subtypes, user
   journey maps, sitemaps, org charts, or fishbone diagrams, use the SVG/raw route and explain that
   they are editable Feishu diagrams; reserve bound connector claims for relationship diagrams that
   pass the connector check.

## Supported Diagram Guide

Use `assets/diagram-type-guide.svg` as the GitHub/user-facing quick guide image. When answering in
chat, group supported diagrams by category and describe each diagram with one complete sentence:

| Category | Diagram | One-sentence purpose |
| --- | --- | --- |
| 流程与路径类 | 流程图 | 用于表达一件事情从开始到结束的步骤、分支和异常路径。 |
| 流程与路径类 | 决策树 | 用于表达一组规则如何逐层判断，并最终得到不同结果。 |
| 流程与路径类 | 泳道图 | 用于表达多个角色、团队或系统在同一流程中的职责分工。 |
| 流程与路径类 | 用户关键路径 | 用于表达用户完成核心目标时最关键、最短的操作路径。 |
| 流程与路径类 | 页面流程图 / 用户旅程图 | 用于表达页面跳转关系，或用户在各阶段的行为、触点和痛点。 |
| 系统交互与架构类 | 系统上下文图 | 用于表达一个系统的边界，以及它和用户、外部系统的关系。 |
| 系统交互与架构类 | 服务依赖图 | 用于表达服务、模块、数据库、队列之间的调用和依赖关系。 |
| 系统交互与架构类 | 数据流图 | 用于表达数据在系统之间如何产生、加工、流转和存储。 |
| 系统交互与架构类 | 时序图 / 交互流 | 用于表达 API、事件、回调等交互在时间顺序上的发生过程。 |
| 系统交互与架构类 | UML 用例 / 组件 / 部署图 | 用于表达系统参与者、软件组件或运行环境之间的结构关系。 |
| 数据与模型类 | ER 图 | 用于表达数据库表、业务实体、字段和实体之间的关系。 |
| 数据与模型类 | UML 类图 | 用于表达类、属性、方法，以及类之间的继承、组合或依赖。 |
| 数据与模型类 | 状态机图 | 用于表达一个对象在生命周期中有哪些状态，以及如何迁移。 |
| 产品结构与知识类 | 能力地图 / 功能全景 | 用于表达产品或系统有哪些功能模块，以及它们如何分组。 |
| 产品结构与知识类 | 信息架构 / 站点图 | 用于表达页面、内容或导航之间的层级结构。 |
| 产品结构与知识类 | 思维导图 | 用于围绕一个主题发散、整理概念，并形成知识结构。 |
| 产品结构与知识类 | 组织结构图 | 用于表达团队、角色、岗位之间的层级和汇报关系。 |
| 计划与路线类 | 时间线 / 里程碑 | 用于表达关键事件、版本节点或决策点按时间发生的顺序。 |
| 计划与路线类 | 甘特图 | 用于表达任务的开始结束时间、持续周期、依赖和进度。 |
| 计划与路线类 | 产品路线图 | 用于表达产品在不同阶段、版本或周期中的目标和主题。 |
| 分析与决策类 | 矩阵 / 四象限 | 用于按照两个维度比较对象，例如价值、成本、影响或风险。 |
| 分析与决策类 | 优先级矩阵 | 用于对需求、任务或方案进行优先级排序和取舍。 |
| 分析与决策类 | 鱼骨图 | 用于围绕一个问题拆解可能原因，并进行根因分析。 |

Quick selection rule: 讲步骤选流程图；讲规则选决策树；讲责任分工选泳道图；讲系统关系选上下文图或依赖图；讲数据流转选数据流图；讲调用顺序选时序图或交互流；讲比较取舍选矩阵；讲问题原因选鱼骨图。

## Example

Use the included example model to smoke-test the skill:

```bash
node scripts/lint-diagram-model.mjs assets/examples/refund-flow.json
node scripts/render-feishu-svg.mjs assets/examples/refund-flow.json /tmp/refund-flow.svg
npm install
node scripts/create-feishu-diagram.mjs assets/examples/refund-flow.json
node scripts/create-feishu-diagram.mjs assets/examples/refund-flow.json --write --overwrite --token "$FEISHU_WHITEBOARD_TOKEN"
node scripts/create-feishu-diagram.mjs assets/examples/refund-flow.json --bound-connectors
node scripts/create-feishu-diagram.mjs assets/examples/refund-flow.json --svg-only
node scripts/extract-code-diagram-model.mjs /path/to/repo /tmp/repo-dependencies.json
```
