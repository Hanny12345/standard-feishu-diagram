#!/usr/bin/env node
import fs from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/lint-diagram-model.mjs <diagram.json>");
  process.exit(2);
}

const allowedTypes = new Set([
  "flowchart",
  "user-critical-path",
  "page-flow",
  "swimlane",
  "sequence",
  "interaction-flow",
  "data-flow",
  "state-machine",
  "system-context",
  "capability-map",
  "feature-overview",
  "service-dependency",
  "er",
  "decision-tree",
  "user-journey",
  "information-architecture",
  "sitemap",
  "mind-map",
  "org-chart",
  "timeline",
  "gantt",
  "product-roadmap",
  "matrix",
  "priority-matrix",
  "fishbone",
  "uml-use-case",
  "uml-class",
  "uml-component",
  "uml-deployment"
]);

const errors = [];
const warnings = [];

function readJson(path) {
  try {
    return JSON.parse(fs.readFileSync(path, "utf8"));
  } catch (error) {
    errors.push(`Cannot read JSON: ${error.message}`);
    return null;
  }
}

function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function arr(value) {
  return Array.isArray(value) ? value : [];
}

const model = readJson(file);
if (!model) finish();
const effectiveDiagramType = normalizeDiagramType(model.diagramType);

if (!hasText(model.title)) errors.push("title is required.");
if (!allowedTypes.has(model.diagramType)) {
  errors.push(`diagramType must be one of: ${Array.from(allowedTypes).join(", ")}.`);
}

const nodes = arr(model.nodes);
const edges = arr(model.edges);
const participants = arr(model.participants);
const messages = arr(model.messages);
const ids = new Set();

if (model.diagramType === "sequence") {
  if (participants.length < 2) errors.push("sequence diagrams need at least two participants.");
  for (const p of participants) {
    if (!hasText(p.id)) errors.push("participant.id is required.");
    if (!hasText(p.label)) errors.push(`participant ${p.id || "<missing>"} needs label.`);
    if (ids.has(p.id)) errors.push(`duplicate participant id: ${p.id}`);
    ids.add(p.id);
  }
  if (messages.length === 0) errors.push("sequence diagrams need messages.");
  for (const m of messages) checkEdgeLike(m, "message", ids);
} else {
  if (nodes.length === 0 && !diagramCanUseStructuredItems(effectiveDiagramType)) errors.push("nodes are required.");
  for (const n of nodes) {
    if (!hasText(n.id)) errors.push("node.id is required.");
    if (!hasText(n.type)) errors.push(`node ${n.id || "<missing>"} needs type.`);
    if (!hasText(n.label)) errors.push(`node ${n.id || "<missing>"} needs label.`);
    if (ids.has(n.id)) errors.push(`duplicate node id: ${n.id}`);
    ids.add(n.id);
    if (String(n.label || "").length > 80) warnings.push(`node ${n.id} label is long; consider description.`);
  }
  if (edges.length === 0 && !diagramCanOmitEdges(effectiveDiagramType)) warnings.push("diagram has no edges.");
  for (const e of edges) checkEdgeLike(e, "edge", ids);
}

if (effectiveDiagramType === "flowchart" || effectiveDiagramType === "decision-tree") {
  const starts = nodes.filter((n) => n.type === "start");
  const ends = nodes.filter((n) => n.type === "end" || n.type === "terminal");
  if (starts.length === 0) errors.push("flowcharts should include a start node.");
  if (ends.length === 0) errors.push("flowcharts should include at least one end node.");
  for (const n of nodes.filter((node) => node.type === "decision")) {
    const outgoing = edges.filter((e) => e.from === n.id);
    if (outgoing.length < 2) warnings.push(`decision node ${n.id} should have at least two outgoing branches.`);
    for (const e of outgoing) {
      if (!hasText(e.label) && !hasText(e.condition)) {
        errors.push(`edge from decision ${n.id} to ${e.to} needs label or condition.`);
      }
    }
  }
}

if (effectiveDiagramType === "swimlane") {
  const laneIds = new Set(arr(model.lanes).map((lane) => lane.id));
  if (laneIds.size === 0) errors.push("swimlane diagrams require lanes.");
  for (const n of nodes) {
    if (!hasText(n.lane)) errors.push(`node ${n.id} needs lane.`);
    else if (!laneIds.has(n.lane)) errors.push(`node ${n.id} references unknown lane ${n.lane}.`);
  }
}

if (effectiveDiagramType === "data-flow") {
  for (const e of edges) {
    if (!hasText(e.label)) errors.push(`data-flow edge ${e.from}->${e.to} must name the data payload.`);
  }
}

if (effectiveDiagramType === "state-machine") {
  for (const n of nodes) {
    if (!["state", "start", "terminal", "end"].includes(n.type)) {
      warnings.push(`state-machine node ${n.id} has non-state type ${n.type}.`);
    }
  }
}

if (effectiveDiagramType === "er") {
  for (const n of nodes) {
    if (n.type !== "entity") warnings.push(`ER node ${n.id} should use type "entity".`);
  }
}

if (effectiveDiagramType === "capability-map" || effectiveDiagramType === "feature-overview") {
  const groupIds = new Set(arr(model.groups).map((group) => group.id));
  if (groupIds.size === 0) errors.push(`${model.diagramType} diagrams require groups.`);
  for (const n of nodes) {
    if (!hasText(n.group)) errors.push(`node ${n.id} needs group.`);
    else if (!groupIds.has(n.group)) errors.push(`node ${n.id} references unknown group ${n.group}.`);
  }
  if (edges.length > Math.max(8, Math.floor(nodes.length * 0.7))) {
    errors.push(`${model.diagramType} has too many edges for an overview. Keep only essential relationships or use service-dependency.`);
  }
}

if (effectiveDiagramType === "service-dependency" || effectiveDiagramType === "system-context") {
  if (nodes.length > 18) warnings.push(`${model.diagramType} has ${nodes.length} nodes; consider clustering or splitting.`);
  if (edges.length > 28) warnings.push(`${model.diagramType} has ${edges.length} edges; dense graphs need clustering or multiple diagrams.`);
}

if (effectiveDiagramType === "gantt") {
  const tasks = arr(model.tasks).length ? arr(model.tasks) : nodes;
  if (tasks.length === 0) errors.push("gantt diagrams require tasks or nodes.");
  for (const task of tasks) {
    if (!hasText(task.start) || !hasText(task.end)) {
      warnings.push(`gantt task ${task.id || task.label || "<missing>"} should include start and end.`);
    }
  }
}

if (effectiveDiagramType === "matrix" || effectiveDiagramType === "priority-matrix") {
  const items = arr(model.items).length ? arr(model.items) : nodes;
  if (items.length === 0) errors.push(`${model.diagramType} diagrams require items or nodes.`);
  if (!model.axes && effectiveDiagramType === "matrix") warnings.push("matrix should include axes.x and axes.y.");
}

if (effectiveDiagramType === "user-journey") {
  if (arr(model.stages).length === 0 && nodes.length === 0) errors.push("user-journey diagrams require stages or nodes.");
}

if (effectiveDiagramType === "product-roadmap") {
  if (arr(model.phases).length === 0 && arr(model.releases).length === 0 && nodes.length === 0) {
    errors.push("product-roadmap diagrams require phases, releases, or nodes.");
  }
}

finish();

function checkEdgeLike(edge, noun, knownIds) {
  const from = edge.from ?? edge.source;
  const to = edge.to ?? edge.target;
  if (!hasText(from)) errors.push(`${noun}.from is required.`);
  if (!hasText(to)) errors.push(`${noun}.to is required.`);
  if (hasText(from) && !knownIds.has(from)) errors.push(`${noun} references unknown from id: ${from}`);
  if (hasText(to) && !knownIds.has(to)) errors.push(`${noun} references unknown to id: ${to}`);
  if (!hasText(edge.label) && !hasText(edge.condition)) {
    errors.push(`${noun} ${from || "?"}->${to || "?"} needs label or condition.`);
  }
  const vague = new Set(["call", "process", "next", "send", "notify", "handle"]);
  if (vague.has(String(edge.label || "").trim().toLowerCase())) {
    warnings.push(`${noun} ${from}->${to} label "${edge.label}" is too vague.`);
  }
}

function normalizeDiagramType(type) {
  if (type === "user-critical-path" || type === "page-flow") return "flowchart";
  if (type === "interaction-flow") return "service-dependency";
  if (type === "information-architecture" || type === "sitemap" || type === "mind-map" || type === "org-chart") return type;
  if (type === "uml-component" || type === "uml-deployment" || type === "uml-use-case" || type === "uml-class") return type;
  return type;
}

function diagramCanOmitEdges(type) {
  return new Set([
    "er",
    "user-journey",
    "timeline",
    "gantt",
    "product-roadmap",
    "matrix",
    "priority-matrix",
    "fishbone"
  ]).has(type);
}

function diagramCanUseStructuredItems(type) {
  return new Set([
    "user-journey",
    "timeline",
    "gantt",
    "product-roadmap",
    "matrix",
    "priority-matrix",
    "fishbone"
  ]).has(type);
}

function finish() {
  for (const warning of warnings) console.warn(`WARN: ${warning}`);
  for (const error of errors) console.error(`ERROR: ${error}`);
  if (errors.length) process.exit(1);
  console.log(`OK: ${file} passed with ${warnings.length} warning(s).`);
}
