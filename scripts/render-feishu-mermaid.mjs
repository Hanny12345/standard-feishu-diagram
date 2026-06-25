#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const input = process.argv[2];
const output = process.argv[3];

if (!input || !output) {
  console.error("Usage: node scripts/render-feishu-mermaid.mjs <diagram.json> <output.mmd>");
  process.exit(2);
}

const model = JSON.parse(fs.readFileSync(input, "utf8"));
const effectiveDiagramType = normalizeDiagramType(model.diagramType);
const supportedTypes = new Set([
  "flowchart",
  "decision-tree",
  "swimlane",
  "sequence",
  "data-flow",
  "state-machine",
  "system-context",
  "service-dependency",
  "capability-map",
  "feature-overview",
  "er",
  "uml-use-case",
  "uml-class",
  "information-architecture",
  "sitemap",
  "mind-map",
  "org-chart"
]);

if (!supportedTypes.has(effectiveDiagramType)) {
  console.error(`ERROR: Mermaid-bound output does not support ${model.diagramType || "unknown"}.`);
  process.exit(2);
}

const nodes = Array.isArray(model.nodes) ? model.nodes : [];
const edges = Array.isArray(model.edges) ? model.edges : [];
const idMap = new Map();
nodes.forEach((node, index) => idMap.set(node.id, safeMermaidId(node.id, index)));

const lines = renderMermaid(model);

fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, `${lines.join("\n")}\n`);
console.log(`Wrote ${output}`);

function renderMermaid(currentModel) {
  const diagramType = normalizeDiagramType(currentModel.diagramType);
  if (diagramType === "sequence") return renderSequence(currentModel);
  if (diagramType === "state-machine") return renderStateMachine(currentModel);
  if (diagramType === "er") return renderEr(currentModel);
  if (diagramType === "uml-class") return renderClassDiagram(currentModel);
  if (diagramType === "uml-use-case") return renderUseCaseGraph(currentModel);
  if (isHierarchyDiagram(diagramType)) return renderHierarchyGraph(currentModel);
  return renderFlowGraph(currentModel);
}

function renderFlowGraph(currentModel) {
  const diagramType = normalizeDiagramType(currentModel.diagramType);
  const direction = currentModel.direction === "TB" || currentModel.direction === "TD" ? "TD" : diagramType === "flowchart" || diagramType === "decision-tree" ? "TD" : "LR";
  const output = [`flowchart ${direction}`];
  const grouped = new Set();

  if (diagramType === "swimlane" && Array.isArray(currentModel.lanes)) {
    for (const lane of currentModel.lanes) {
      const laneNodes = nodes.filter((node) => node.lane === lane.id);
      output.push(`  subgraph ${safeMermaidId(`lane_${lane.id}`, 0)}["${mermaidText(lane.label || lane.id)}"]`);
      for (const node of laneNodes) {
        output.push(`    ${idMap.get(node.id)}${nodeShape(node, mermaidText(node.label || node.id))}`);
        grouped.add(node.id);
      }
      output.push("  end");
    }
  } else if ((diagramType === "capability-map" || diagramType === "feature-overview") && Array.isArray(currentModel.groups)) {
    for (const group of currentModel.groups) {
      const groupNodes = nodes.filter((node) => node.group === group.id);
      output.push(`  subgraph ${safeMermaidId(`group_${group.id}`, 0)}["${mermaidText(group.label || group.id)}"]`);
      for (const node of groupNodes) {
        output.push(`    ${idMap.get(node.id)}${nodeShape(node, mermaidText(node.label || node.id))}`);
        grouped.add(node.id);
      }
      output.push("  end");
    }
  }

  for (const node of nodes) {
    if (grouped.has(node.id)) continue;
    output.push(`  ${idMap.get(node.id)}${nodeShape(node, mermaidText(node.label || node.id))}`);
  }

  for (const edge of edges) {
    pushFlowEdge(output, edge);
  }
  return output;
}

function pushFlowEdge(output, edge) {
  const from = idMap.get(edge.from);
  const to = idMap.get(edge.to);
  if (!from || !to) return;
  const label = mermaidText(edge.label || edge.condition || "");
  const arrow = edge.kind === "dependency" ? "-.->" : "-->";
  output.push(label ? `  ${from} ${arrow}|${label}| ${to}` : `  ${from} ${arrow} ${to}`);
}

function renderSequence(currentModel) {
  const participants = Array.isArray(currentModel.participants) ? currentModel.participants : [];
  const messages = Array.isArray(currentModel.messages) ? currentModel.messages : [];
  const output = ["sequenceDiagram"];
  const participantIds = new Map();
  participants.forEach((participant, index) => {
    const id = safeMermaidId(participant.id, index);
    participantIds.set(participant.id, id);
    output.push(`  participant ${id} as ${mermaidText(participant.label || participant.id)}`);
  });
  for (const message of messages) {
    const from = participantIds.get(message.from);
    const to = participantIds.get(message.to);
    if (!from || !to) continue;
    const arrow = message.kind === "return" ? "-->>" : message.kind === "async" ? "-)" : "->>";
    output.push(`  ${from}${arrow}${to}: ${mermaidText(message.label || "")}`);
  }
  return output;
}

function renderStateMachine(currentModel) {
  const output = ["stateDiagram-v2"];
  for (const node of nodes.filter((item) => !["start"].includes(item.type))) {
    output.push(`  state "${mermaidText(node.label || node.id)}" as ${idMap.get(node.id)}`);
  }
  for (const edge of edges) {
    const fromNode = nodes.find((node) => node.id === edge.from);
    const toNode = nodes.find((node) => node.id === edge.to);
    const from = fromNode?.type === "start" ? "[*]" : idMap.get(edge.from);
    const to = toNode?.type === "end" && edge.to === "__end" ? "[*]" : idMap.get(edge.to);
    if (!from || !to) continue;
    output.push(`  ${from} --> ${to}: ${mermaidText(edge.label || edge.condition || "")}`);
  }
  return output;
}

function renderEr(currentModel) {
  const output = ["erDiagram"];
  for (const edge of edges) {
    const from = idMap.get(edge.from);
    const to = idMap.get(edge.to);
    if (!from || !to) continue;
    output.push(`  ${from} ${edge.cardinality || "||--o{"} ${to} : ${erRelation(edge.label || "relates_to")}`);
  }
  for (const node of nodes) {
    const id = idMap.get(node.id);
    const fields = Array.isArray(node.fields) ? node.fields : [];
    if (fields.length === 0) continue;
    output.push(`  ${id} {`);
    for (const field of fields.slice(0, 12)) {
      output.push(`    ${erField(field)}`);
    }
    output.push("  }");
  }
  return output;
}

function renderUseCaseGraph(currentModel) {
  const output = ["flowchart LR"];
  const actorNodes = nodes.filter((node) => node.type === "actor");
  const useCaseNodes = nodes.filter((node) => node.type !== "actor");
  for (const actor of actorNodes) {
    output.push(`  ${idMap.get(actor.id)}[/"${mermaidText(actor.label || actor.id)}"/]`);
  }
  if (useCaseNodes.length > 0) {
    output.push(`  subgraph system_boundary["${mermaidText(currentModel.system || currentModel.title || "System")}"]`);
    for (const node of useCaseNodes) {
      output.push(`    ${idMap.get(node.id)}(["${mermaidText(node.label || node.id)}"])`);
    }
    output.push("  end");
  }
  for (const edge of edges) {
    pushFlowEdge(output, edge);
  }
  return output;
}

function renderClassDiagram() {
  const output = ["classDiagram"];
  for (const node of nodes) {
    const classId = idMap.get(node.id);
    output.push(`  class ${classId}["${mermaidText(node.label || node.id)}"]`);
    const fields = Array.isArray(node.fields) ? node.fields : [];
    const methods = Array.isArray(node.methods) ? node.methods : [];
    if (fields.length > 0 || methods.length > 0) {
      output.push(`  class ${classId} {`);
      for (const field of fields.slice(0, 10)) output.push(`    ${classMember(field)}`);
      for (const method of methods.slice(0, 8)) output.push(`    ${classMember(method)}`);
      output.push("  }");
    }
  }
  for (const edge of edges) {
    const from = idMap.get(edge.from);
    const to = idMap.get(edge.to);
    if (!from || !to) continue;
    const relation = classRelation(edge.label);
    const label = classRelationHasSemanticLabel(edge.label) ? "" : ` : ${mermaidText(edge.label || "relates")}`;
    output.push(`  ${from} ${relation} ${to}${label}`);
  }
  return output;
}

function renderHierarchyGraph(currentModel) {
  const direction = currentModel.direction === "TB" || currentModel.direction === "TD" ? "TD" : "LR";
  const output = [`flowchart ${direction}`];
  const incoming = new Set(edges.map((edge) => edge.to));
  const roots = nodes.filter((node) => node.type === "root" || !incoming.has(node.id));
  const rootIds = new Set(roots.map((node) => node.id));
  for (const node of nodes) {
    const id = idMap.get(node.id);
    const label = mermaidText([node.label, node.description].filter(Boolean).join("<br/>"));
    if (rootIds.has(node.id)) output.push(`  ${id}(["${label}"])`);
    else if (["section", "topic", "team"].includes(node.type)) output.push(`  ${id}["${label}"]`);
    else output.push(`  ${id}("${label}")`);
  }
  for (const edge of edges) {
    pushFlowEdge(output, edge);
  }
  return output;
}

function nodeShape(node, label) {
  if (node.type === "decision") return `{"${label}"}`;
  if (["start", "end", "terminal"].includes(node.type)) return `(["${label}"])`;
  if (["database", "data-store", "queue", "entity"].includes(node.type)) return `[("${label}")]`;
  return `["${label}"]`;
}

function classRelation(value) {
  const label = String(value || "").toLowerCase();
  if (/继承|extends|generalization|inherit/.test(label)) return "--|>";
  if (/实现|implements|realization/.test(label)) return "..|>";
  if (/组合|composition/.test(label)) return "*--";
  if (/聚合|aggregation/.test(label)) return "o--";
  if (/依赖|dependency|uses|调用/.test(label)) return "..>";
  return "-->";
}

function classRelationHasSemanticLabel(value) {
  return /继承|extends|generalization|inherit|实现|implements|realization|组合|composition|聚合|aggregation|依赖|dependency|uses|调用/.test(String(value || "").toLowerCase());
}

function classMember(value) {
  const text = typeof value === "string" ? value : [value.name, value.type].filter(Boolean).join(": ");
  return mermaidText(text).replace(/[{}]/g, "");
}

function isHierarchyDiagram(type) {
  return new Set(["information-architecture", "sitemap", "mind-map", "org-chart"]).has(type);
}

function safeMermaidId(value, index) {
  const base = String(value || "")
    .trim()
    .replace(/[^a-zA-Z0-9_]/g, "_")
    .replace(/^([^a-zA-Z_])/, "_$1")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  const id = base || `node_${index + 1}`;
  const reserved = new Set(["end", "class", "click", "style", "linkstyle", "subgraph", "flowchart", "graph", "state", "erdiagram"]);
  return reserved.has(id.toLowerCase()) ? `${id}_node` : id;
}

function mermaidText(value) {
  return String(value)
    .replaceAll("\\", "\\\\")
    .replaceAll("\"", "'")
    .replaceAll("|", "/")
    .replaceAll("\n", " ");
}

function erRelation(value) {
  return String(value || "relates_to")
    .trim()
    .replace(/[^a-zA-Z0-9_\u4e00-\u9fa5-]+/g, "_")
    .replace(/^_+|_+$/g, "") || "relates_to";
}

function erField(value) {
  const text = typeof value === "string" ? value : [value.type, value.name, value.key].filter(Boolean).join(" ");
  const parts = String(text).trim().split(/\s+/);
  if (parts.length >= 2) {
    const type = erType(parts[0]);
    const name = erRelation(parts.slice(1).join("_"));
    return `${type} ${name}`;
  }
  return `string ${erRelation(text || "field")}`;
}

function erType(value) {
  const normalized = String(value || "string").toLowerCase();
  if (["int", "integer", "number"].includes(normalized)) return "int";
  if (["bool", "boolean"].includes(normalized)) return "boolean";
  if (["date", "datetime", "timestamp"].includes(normalized)) return "datetime";
  return "string";
}

function normalizeDiagramType(type) {
  if (type === "user-critical-path" || type === "page-flow") return "flowchart";
  if (type === "interaction-flow") return "service-dependency";
  return type;
}
