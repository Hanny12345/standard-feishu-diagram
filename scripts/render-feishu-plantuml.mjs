#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const input = process.argv[2];
const output = process.argv[3];

if (!input || !output) {
  console.error("Usage: node scripts/render-feishu-plantuml.mjs <diagram.json> <output.puml>");
  process.exit(2);
}

const model = JSON.parse(fs.readFileSync(input, "utf8"));

if (model.diagramType !== "swimlane") {
  console.error(`ERROR: PlantUML output currently supports swimlane only, got ${model.diagramType || "unknown"}.`);
  process.exit(2);
}

const nodes = Array.isArray(model.nodes) ? model.nodes : [];
const edges = Array.isArray(model.edges) ? model.edges : [];
const byId = new Map(nodes.map((node) => [node.id, node]));
const lanes = Array.isArray(model.lanes) ? model.lanes : [];
const laneLabels = new Map(lanes.map((lane) => [lane.id, lane.label || lane.id]));
const pathNodes = buildMainPath();

const lines = ["@startuml"];
lines.push(`title ${plantText(model.title || "Swimlane Diagram")}`);
let currentLane = "";
for (const node of pathNodes) {
  const lane = laneLabels.get(node.lane) || node.lane || "Unassigned";
  if (lane !== currentLane) {
    lines.push(`|${plantText(lane)}|`);
    currentLane = lane;
  }
  if (node.type === "start") lines.push("start");
  lines.push(`:${plantText(node.label || node.id)};`);
  if (["end", "terminal"].includes(node.type)) lines.push("stop");
}
lines.push("@enduml");

fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, `${lines.join("\n")}\n`);
console.log(`Wrote ${output}`);

function buildMainPath() {
  const start = nodes.find((node) => node.type === "start") || nodes[0];
  if (!start) return [];
  const ordered = [];
  const visited = new Set();
  let current = start;
  while (current && !visited.has(current.id) && ordered.length < nodes.length) {
    ordered.push(current);
    visited.add(current.id);
    const nextEdge = edges.find((edge) => edge.from === current.id && !visited.has(edge.to));
    current = nextEdge ? byId.get(nextEdge.to) : null;
  }
  for (const node of nodes) {
    if (!visited.has(node.id)) ordered.push(node);
  }
  return ordered;
}

function plantText(value) {
  return String(value)
    .replaceAll("\\", "\\\\")
    .replaceAll("\n", " ")
    .replaceAll("|", "/")
    .replaceAll(";", ",");
}
