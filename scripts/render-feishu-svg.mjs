#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const input = process.argv[2];
const output = process.argv[3];
if (!input || !output) {
  console.error("Usage: node scripts/render-feishu-svg.mjs <diagram.json> <output.svg>");
  process.exit(2);
}

const model = JSON.parse(fs.readFileSync(input, "utf8"));
const effectiveDiagramType = normalizeDiagramType(model.diagramType);
const palettePath = new URL("../assets/palettes.json", import.meta.url);
const palettes = JSON.parse(fs.readFileSync(palettePath, "utf8"));
const colors = palettes.default;

let W = 1680;
const margin = 72;
const nodeW = 210;
const nodeH = 82;
const gapX = 128;
const gapY = 92;

const nodes = Array.isArray(model.nodes) ? model.nodes : [];
const edges = Array.isArray(model.edges) ? model.edges : [];
const byId = new Map(nodes.map((n) => [n.id, n]));
const positions = new Map();

let body = [];
let height = 900;

if (effectiveDiagramType === "sequence") {
  height = renderSequence();
} else if (effectiveDiagramType === "swimlane") {
  height = renderSwimlane();
} else if (effectiveDiagramType === "capability-map" || effectiveDiagramType === "feature-overview") {
  height = renderCapabilityMap();
} else if (effectiveDiagramType === "user-journey") {
  height = renderUserJourney();
} else if (effectiveDiagramType === "information-architecture" || effectiveDiagramType === "sitemap" || effectiveDiagramType === "mind-map" || effectiveDiagramType === "org-chart") {
  height = renderHierarchy();
} else if (effectiveDiagramType === "timeline") {
  height = renderTimeline();
} else if (effectiveDiagramType === "gantt") {
  height = renderGantt();
} else if (effectiveDiagramType === "product-roadmap") {
  height = renderRoadmap();
} else if (effectiveDiagramType === "matrix" || effectiveDiagramType === "priority-matrix") {
  height = renderMatrix();
} else if (effectiveDiagramType === "fishbone") {
  height = renderFishbone();
} else if (effectiveDiagramType === "uml-use-case") {
  height = renderUseCase();
} else if (effectiveDiagramType === "uml-class") {
  height = renderUmlClass();
} else if (effectiveDiagramType === "uml-component" || effectiveDiagramType === "uml-deployment") {
  height = renderLayeredGraph({ systemMode: true });
} else if (effectiveDiagramType === "er") {
  height = renderGraph({ entityMode: true });
} else if (effectiveDiagramType === "system-context" || effectiveDiagramType === "service-dependency") {
  height = renderLayeredGraph({ systemMode: true });
} else if (effectiveDiagramType === "flowchart" || effectiveDiagramType === "decision-tree") {
  height = renderStandardFlowchart();
} else {
  height = renderFlowLike();
}

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}">
  <defs>
    <marker id="arrow" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto" markerUnits="strokeWidth">
      <path d="M0 0 L10 5 L0 10 z" fill="${colors.line}"/>
    </marker>
    <marker id="arrow-error" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto" markerUnits="strokeWidth">
      <path d="M0 0 L10 5 L0 10 z" fill="${colors.error}"/>
    </marker>
  </defs>
  <rect x="0" y="0" width="${W}" height="${height}" fill="${colors.canvas}"/>
  <text x="${margin}" y="62" font-size="32" font-weight="700" fill="${colors.text}">${esc(model.title || "Diagram")}</text>
${body.join("\n")}
</svg>
`;

fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, svg);
console.log(`Wrote ${output}`);

function normalizeDiagramType(type) {
  if (type === "user-critical-path" || type === "page-flow") return "flowchart";
  if (type === "interaction-flow") return "service-dependency";
  return type;
}

function renderFlowLike() {
  const levels = assignLevels(nodes, edges);
  const columns = groupBy(nodes, (n) => levels.get(n.id) ?? 0);
  const colKeys = Array.from(columns.keys()).sort((a, b) => a - b);
  let maxY = 0;
  let maxX = W;
  for (const col of colKeys) {
    const colNodes = columns.get(col);
    colNodes.forEach((n, row) => {
      const x = margin + col * (nodeW + gapX);
      const y = 132 + row * (nodeH + gapY);
      positions.set(n.id, { x, y, w: nodeW, h: nodeH });
      maxX = Math.max(maxX, x + nodeW + margin);
      maxY = Math.max(maxY, y + nodeH + margin);
    });
  }
  W = Math.max(W, maxX);
  drawEdges();
  for (const n of nodes) drawNode(n, positions.get(n.id));
  return Math.max(520, maxY);
}

function renderStandardFlowchart() {
  W = 1420;
  const mainX = 430;
  const branchX = 880;
  const top = 126;
  const stepY = 142;
  const mainPath = buildMainPath();
  const mainIds = new Set(mainPath.map((n) => n.id));
  const branchSlots = new Map();
  let maxY = top;

  mainPath.forEach((n, index) => {
    const y = top + index * stepY;
    positions.set(n.id, { x: mainX, y, w: 260, h: 86 });
    maxY = Math.max(maxY, y + 86 + margin);
  });

  for (const edge of edges) {
    const target = byId.get(edge.to);
    if (!target || mainIds.has(edge.to) || positions.has(edge.to)) continue;
    const sourcePos = positions.get(edge.from);
    if (!sourcePos) continue;
    const slot = branchSlots.get(edge.from) || 0;
    branchSlots.set(edge.from, slot + 1);
    const y = sourcePos.y + slot * 112;
    positions.set(edge.to, { x: branchX, y, w: 280, h: 86 });
    maxY = Math.max(maxY, y + 86 + margin);
  }

  const unplaced = nodes.filter((n) => !positions.has(n.id));
  unplaced.forEach((n, index) => {
    const y = top + (mainPath.length + index) * stepY;
    positions.set(n.id, { x: branchX, y, w: 280, h: 86 });
    maxY = Math.max(maxY, y + 86 + margin);
  });

  drawFlowchartEdges();
  for (const n of nodes) drawNode(n, positions.get(n.id), { flowchartMode: true });
  return Math.max(720, maxY);
}

function renderSwimlane() {
  const lanes = Array.isArray(model.lanes) ? model.lanes : [];
  const laneH = 160;
  const laneTop = 112;
  const laneLabelW = 190;
  lanes.forEach((lane, i) => {
    const y = laneTop + i * laneH;
    body.push(rect(36, y, W - 72, laneH - 14, 10, colors.boundary, "#CBD5E1", 1));
    body.push(text(64, y + 50, lane.label, 20, 700, colors.text));
  });
  const laneIndex = new Map(lanes.map((lane, i) => [lane.id, i]));
  const counts = new Map();
  for (const n of nodes) {
    const li = laneIndex.get(n.lane) ?? 0;
    const index = counts.get(n.lane) ?? 0;
    counts.set(n.lane, index + 1);
    const x = 260 + index * (nodeW + gapX);
    const y = laneTop + li * laneH + 38;
    positions.set(n.id, { x, y, w: nodeW, h: nodeH });
  }
  drawEdges();
  for (const n of nodes) drawNode(n, positions.get(n.id));
  return Math.max(420, laneTop + lanes.length * laneH + margin);
}

function renderSequence() {
  const participants = Array.isArray(model.participants) ? model.participants : [];
  const messages = Array.isArray(model.messages) ? model.messages : [];
  const top = 120;
  const stepY = 88;
  const partGap = Math.min(240, (W - margin * 2) / Math.max(1, participants.length - 1));
  const px = new Map();
  participants.forEach((p, i) => {
    const x = margin + i * partGap;
    px.set(p.id, x);
    body.push(rect(x - 82, top, 164, 58, 8, colors.primaryFill, colors.primary, 2));
    body.push(wrappedText(x - 68, top + 24, 136, p.label, 16, 700, colors.text));
    body.push(line(x, top + 68, x, top + 110 + messages.length * stepY, "#94A3B8", 2, "6 8", false));
  });
  messages.forEach((m, i) => {
    const y = top + 112 + i * stepY;
    const x1 = px.get(m.from);
    const x2 = px.get(m.to);
    const stroke = m.kind === "error" ? colors.error : colors.line;
    const dash = m.kind === "async" || m.kind === "return" ? "8 8" : "";
    body.push(line(x1, y, x2, y, stroke, 2.5, dash, true));
    body.push(labelBox((x1 + x2) / 2 - 95, y - 34, 190, m.label, m.kind === "error"));
  });
  return top + 170 + messages.length * stepY;
}

function renderCapabilityMap() {
  const groups = Array.isArray(model.groups) ? model.groups : [];
  const groupNodes = new Map(groups.map((g) => [g.id, nodes.filter((n) => n.group === g.id)]));
  const top = 118;
  const groupW = 455;
  const groupGap = 42;
  const cardW = 365;
  const cardH = 92;
  const cols = 3;
  let maxY = top;

  groups.forEach((group, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = margin + col * (groupW + groupGap);
    const y = top + row * 330;
    const items = groupNodes.get(group.id) || [];
    const groupH = Math.max(220, 82 + items.length * 112);
    maxY = Math.max(maxY, y + groupH + margin);
    body.push(rect(x, y, groupW, groupH, 14, "#FFFFFF", "#CBD5E1", 1.4));
    body.push(rect(x, y, groupW, 48, 14, colors.boundary, "#CBD5E1", 1.4));
    body.push(text(x + 22, y + 31, group.label, 18, 800, colors.text));
    items.forEach((n, index) => {
      const nx = x + 44;
      const ny = y + 72 + index * 112;
      positions.set(n.id, { x: nx, y: ny, w: cardW, h: cardH });
    });
  });

  drawSparseOverviewEdges();
  for (const n of nodes) drawNode(n, positions.get(n.id), { overviewMode: true });
  return Math.max(560, maxY);
}

function renderUserJourney() {
  const stages = Array.isArray(model.stages) && model.stages.length
    ? model.stages
    : nodes.map((node) => ({ id: node.id, label: node.label, actions: [node.description || ""].filter(Boolean) }));
  const rows = [
    { key: "actions", label: "Actions" },
    { key: "touchpoints", label: "Touchpoints" },
    { key: "painPoints", label: "Pain points" },
    { key: "opportunities", label: "Opportunities" }
  ];
  const top = 118;
  const labelW = 170;
  const colW = 250;
  const rowH = 106;
  W = Math.max(1280, margin * 2 + labelW + stages.length * colW);
  body.push(rect(margin, top, W - margin * 2, 48, 10, colors.boundary, "#CBD5E1", 1.2));
  body.push(text(margin + 20, top + 31, "Stages", 17, 800, colors.mutedText));
  stages.forEach((stage, index) => {
    const x = margin + labelW + index * colW;
    body.push(rect(x, top, colW, 48, 0, "#FFFFFF", "#CBD5E1", 1));
    body.push(wrappedText(x + 16, top + 30, colW - 32, stage.label || stage.id || `Stage ${index + 1}`, 16, 800, colors.text));
  });
  rows.forEach((row, rowIndex) => {
    const y = top + 48 + rowIndex * rowH;
    body.push(rect(margin, y, labelW, rowH, 0, "#FFFFFF", "#CBD5E1", 1));
    body.push(wrappedText(margin + 18, y + 36, labelW - 34, row.label, 15, 800, colors.mutedText));
    stages.forEach((stage, index) => {
      const x = margin + labelW + index * colW;
      const values = normalizeList(stage[row.key] ?? stage[row.key.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)] ?? stage.description);
      const fill = row.key === "painPoints" ? colors.errorFill : row.key === "opportunities" ? colors.dataFill : "#FFFFFF";
      body.push(rect(x, y, colW, rowH, 0, fill, "#CBD5E1", 1));
      body.push(wrappedText(x + 14, y + 28, colW - 28, values.join(" / ") || "-", 14, 600, row.key === "painPoints" ? colors.error : colors.text));
    });
  });
  return top + 48 + rows.length * rowH + margin;
}

function renderHierarchy() {
  const root = nodes.find((node) => node.type === "root" || !edges.some((edge) => edge.to === node.id)) || nodes[0];
  if (!root) return 520;
  const cardW = effectiveDiagramType === "mind-map" ? 220 : 240;
  const cardH = 74;
  const gapY = 30;
  const colGap = 96;
  const top = 130;

  // Build parent -> children adjacency from edges (dedup, ignore non-tree cycles).
  const childrenOf = new Map();
  const parentOf = new Map();
  for (const node of nodes) childrenOf.set(node.id, []);
  for (const edge of edges) {
    if (!byId.has(edge.from) || !byId.has(edge.to)) continue;
    if (edge.from === edge.to) continue;
    if (parentOf.has(edge.to)) continue; // first parent wins -> tree
    childrenOf.get(edge.from).push(edge.to);
    parentOf.set(edge.to, edge.from);
  }

  // Recursive subtree layout: each parent is centered on the vertical midpoint of its
  // children cluster, and children are stacked compactly beneath their parent. This keeps
  // every branch self-contained so edges stay short and do not cross between branches.
  const seen2 = new Set();

  // Lay out the root subtree, then stack any disjoint sub-forests below it.
  let cursorY = top;
  const forestRoots = [root.id];
  // Append roots of disconnected subtrees (nodes never reached from root).
  const reached = new Set();
  (function mark(id) {
    if (reached.has(id)) return;
    reached.add(id);
    for (const c of (childrenOf.get(id) || [])) mark(c);
  })(root.id);
  for (const node of nodes) {
    if (!reached.has(node.id) && !parentOf.has(node.id)) forestRoots.push(node.id);
  }

  let maxDepth = 0;
  let globalMaxY = top;
  for (const fr of forestRoots) {
    layoutAt(fr, 0, cursorY);
    const span = subtreeYSpan(fr);
    globalMaxY = Math.max(globalMaxY, span.maxY);
    cursorY = span.maxY + cardH + gapY * 2;
    maxDepth = Math.max(maxDepth, subtreeDepth(fr, 0));
  }

  W = Math.max(1280, margin * 2 + (maxDepth + 1) * cardW + maxDepth * colGap);
  drawEdges({ orthogonal: true });
  for (const n of nodes) drawNode(n, positions.get(n.id));
  return Math.max(620, globalMaxY + margin);

  // --- helpers (closure over positions/childrenOf/cardW/cardH/gapY) ---
  function layoutAt(nodeId, depth, baseY) {
    if (seen2.has(nodeId)) return;
    seen2.add(nodeId);
    const x = margin + depth * (cardW + colGap);
    const kids = childrenOf.get(nodeId) || [];
    if (kids.length === 0) {
      positions.set(nodeId, { x, y: baseY, w: cardW, h: cardH });
      return;
    }
    let y = baseY;
    const childSpans = [];
    for (const kid of kids) {
      layoutAt(kid, depth + 1, y);
      const span = subtreeYSpan(kid);
      childSpans.push(span);
      y = span.maxY + gapY;
    }
    const firstMin = childSpans[0].minY;
    const lastMax = childSpans[childSpans.length - 1].maxY;
    const center = (firstMin + lastMax) / 2;
    positions.set(nodeId, { x, y: center - cardH / 2, w: cardW, h: cardH });
  }
  function subtreeYSpan(nodeId) {
    const p = positions.get(nodeId);
    if (!p) return { minY: top, maxY: top + cardH };
    let minY = p.y;
    let maxY = p.y + p.h;
    for (const c of (childrenOf.get(nodeId) || [])) {
      const s = subtreeYSpan(c);
      minY = Math.min(minY, s.minY);
      maxY = Math.max(maxY, s.maxY);
    }
    return { minY, maxY };
  }
  function subtreeDepth(nodeId, d) {
    const kids = childrenOf.get(nodeId) || [];
    if (kids.length === 0) return d;
    return Math.max(...kids.map((k) => subtreeDepth(k, d + 1)));
  }
}

function renderTimeline() {
  const items = normalizedItems(["milestones", "events"]);
  const top = 210;
  const startX = margin + 80;
  const endX = Math.max(1040, startX + items.length * 220);
  W = endX + margin;
  body.push(line(startX, top, endX, top, colors.line, 3, "", false));
  items.forEach((item, index) => {
    const x = startX + index * ((endX - startX) / Math.max(1, items.length - 1));
    const upper = index % 2 === 0;
    const cardY = upper ? top - 120 : top + 46;
    body.push(`<circle cx="${x}" cy="${top}" r="9" fill="${colors.primary}" stroke="#FFFFFF" stroke-width="3"/>`);
    body.push(line(x, top, x, upper ? cardY + 94 : cardY, colors.line, 1.5, "4 6", false));
    body.push(rect(x - 100, cardY, 200, 94, 10, colors.primaryFill, colors.primary, 1.6));
    body.push(wrappedText(x - 84, cardY + 28, 168, item.label || item.name || item.id || `Milestone ${index + 1}`, 15, 800, colors.text));
    if (item.date || item.time) body.push(text(x - 84, cardY + 72, item.date || item.time, 13, 700, colors.mutedText));
  });
  return top + 210;
}

function renderGantt() {
  const tasks = normalizedItems(["tasks"]);
  const top = 122;
  const left = 300;
  const rowH = 52;
  const chartW = 980;
  W = Math.max(1380, left + chartW + margin);
  const dates = taskDateRange(tasks);
  body.push(rect(margin, top, W - margin * 2, 44, 8, colors.boundary, "#CBD5E1", 1));
  body.push(text(margin + 18, top + 29, "Task", 15, 800, colors.mutedText));
  body.push(text(left, top + 29, formatDate(dates.min), 14, 700, colors.mutedText));
  body.push(text(left + chartW - 90, top + 29, formatDate(dates.max), 14, 700, colors.mutedText));
  tasks.forEach((task, index) => {
    const y = top + 58 + index * rowH;
    const start = parseDateValue(task.start, dates.min);
    const end = parseDateValue(task.end, dates.max);
    const x = left + ((start - dates.min) / Math.max(1, dates.max - dates.min)) * chartW;
    const w = Math.max(38, ((end - start) / Math.max(1, dates.max - dates.min)) * chartW);
    body.push(rect(margin, y, W - margin * 2, rowH - 8, 0, index % 2 ? "#FFFFFF" : "#F1F5F9", "#E2E8F0", 0.8));
    body.push(wrappedText(margin + 18, y + 28, 205, task.label || task.name || task.id || `Task ${index + 1}`, 14, 700, colors.text));
    if (task.owner) body.push(text(margin + 226, y + 28, task.owner, 12, 600, colors.mutedText));
    body.push(rect(x, y + 11, w, 24, 7, task.critical ? colors.errorFill : colors.primaryFill, task.critical ? colors.error : colors.primary, 1.4));
    if (task.progress != null) {
      const progressW = Math.max(0, Math.min(w, w * Number(task.progress)));
      body.push(rect(x, y + 11, progressW, 24, 7, colors.primary, colors.primary, 0));
    }
  });
  return top + 74 + tasks.length * rowH + margin;
}

function renderRoadmap() {
  const phases = Array.isArray(model.phases) && model.phases.length
    ? model.phases
    : groupRoadmapItems(normalizedItems(["releases", "items"]));
  const top = 120;
  const phaseW = 330;
  const gap = 32;
  W = Math.max(1280, margin * 2 + phases.length * phaseW + (phases.length - 1) * gap);
  let maxY = top;
  phases.forEach((phase, index) => {
    const x = margin + index * (phaseW + gap);
    const items = normalizeList(phase.items).map((item) => typeof item === "string" ? { label: item } : item);
    const h = Math.max(260, 84 + items.length * 74);
    body.push(rect(x, top, phaseW, h, 12, "#FFFFFF", "#CBD5E1", 1.4));
    body.push(rect(x, top, phaseW, 52, 12, colors.primaryFill, colors.primary, 1.4));
    body.push(wrappedText(x + 20, top + 33, phaseW - 40, phase.label || phase.name || phase.id || `Phase ${index + 1}`, 17, 800, colors.text));
    items.forEach((item, itemIndex) => {
      const y = top + 72 + itemIndex * 74;
      const fill = item.status === "done" ? colors.dataFill : item.status === "risk" ? colors.errorFill : "#F8FAFC";
      body.push(rect(x + 20, y, phaseW - 40, 54, 8, fill, "#CBD5E1", 1));
      body.push(wrappedText(x + 34, y + 24, phaseW - 68, item.label || item.name || item.id || "Roadmap item", 14, 700, colors.text));
      if (item.outcome) body.push(wrappedText(x + 34, y + 44, phaseW - 68, item.outcome, 12, 500, colors.mutedText));
    });
    maxY = Math.max(maxY, top + h + margin);
  });
  return maxY;
}

function renderMatrix() {
  const items = normalizedItems(["items"]);
  const axis = model.axes || {};
  const left = margin + 110;
  const top = 122;
  const size = 760;
  W = Math.max(1080, left + size + margin + 80);
  body.push(rect(left, top, size, size, 8, "#FFFFFF", "#CBD5E1", 1.4));
  body.push(line(left + size / 2, top, left + size / 2, top + size, "#CBD5E1", 1.2, "", false));
  body.push(line(left, top + size / 2, left + size, top + size / 2, "#CBD5E1", 1.2, "", false));
  body.push(text(left + size / 2 - 50, top + size + 48, axis.x || "X axis", 16, 800, colors.text));
  body.push(`<text x="${left - 58}" y="${top + size / 2 + 40}" font-size="16" font-weight="800" fill="${colors.text}" transform="rotate(-90 ${left - 58} ${top + size / 2 + 40})">${esc(axis.y || "Y axis")}</text>`);
  const quadrants = model.quadrants || ["High Y / Low X", "High Y / High X", "Low Y / Low X", "Low Y / High X"];
  body.push(wrappedText(left + 18, top + 30, 220, quadrants[0], 13, 700, colors.mutedText));
  body.push(wrappedText(left + size / 2 + 18, top + 30, 220, quadrants[1], 13, 700, colors.mutedText));
  body.push(wrappedText(left + 18, top + size / 2 + 30, 220, quadrants[2], 13, 700, colors.mutedText));
  body.push(wrappedText(left + size / 2 + 18, top + size / 2 + 30, 220, quadrants[3], 13, 700, colors.mutedText));
  items.forEach((item, index) => {
    const px = clamp(Number(item.x ?? item.impact ?? item.value ?? 0.5), 0, 1);
    const py = clamp(Number(item.y ?? item.effort ?? item.risk ?? 0.5), 0, 1);
    const x = left + px * size;
    const y = top + (1 - py) * size;
    const w = Math.max(96, Math.min(180, String(item.label || item.name || item.id || "").length * 13));
    body.push(rect(x - w / 2, y - 18, w, 36, 18, item.critical ? colors.errorFill : colors.primaryFill, item.critical ? colors.error : colors.primary, 1.3));
    body.push(wrappedText(x - w / 2 + 12, y + 5, w - 24, item.label || item.name || item.id || `Item ${index + 1}`, 13, 700, colors.text));
  });
  return top + size + 90;
}

function renderFishbone() {
  const problem = model.problem || model.title || "Problem";
  const categories = Array.isArray(model.categories) && model.categories.length
    ? model.categories
    : groupFishboneCategories(nodes);
  const top = 150;
  const spineY = 390;
  const startX = margin + 40;
  const headX = 1240;
  W = Math.max(1420, headX + 220);
  body.push(line(startX, spineY, headX, spineY, colors.line, 3, "", true));
  body.push(rect(headX + 12, spineY - 45, 220, 90, 10, colors.errorFill, colors.error, 2));
  body.push(wrappedText(headX + 30, spineY - 10, 184, problem, 17, 800, colors.text));
  categories.forEach((category, index) => {
    const upper = index % 2 === 0;
    const anchorX = startX + 150 + Math.floor(index / 2) * 250;
    const endY = upper ? top + 20 : spineY + 230;
    const endX = anchorX + 130;
    body.push(line(anchorX, spineY, endX, endY, colors.line, 2.2, "", false));
    body.push(rect(endX - 95, endY - (upper ? 58 : -12), 190, 42, 8, colors.decisionFill, colors.decision, 1.4));
    body.push(wrappedText(endX - 78, endY - (upper ? 33 : -38), 156, category.label || category.name || `Cause ${index + 1}`, 14, 800, colors.text));
    const causes = normalizeList(category.causes || category.items);
    causes.slice(0, 4).forEach((cause, causeIndex) => {
      const cy = upper ? endY + 18 + causeIndex * 34 : endY - 18 - causeIndex * 34;
      const cx = endX - 24 - causeIndex * 16;
      body.push(line(cx, cy, cx - 82, cy + (upper ? 28 : -28), colors.line, 1.5, "", false));
      body.push(wrappedText(cx - 170, cy + (upper ? 24 : -24), 120, String(cause), 12, 600, colors.mutedText));
    });
  });
  return spineY + 320;
}

function renderUseCase() {
  const actors = nodes.filter((node) => node.type === "actor");
  const useCases = nodes.filter((node) => node.type !== "actor");
  const top = 124;
  const actorW = 190;
  const actorH = 70;
  const ucW = 250;
  const ucH = 72;
  const cols = useCases.length > 8 ? 3 : 2;
  const colGap = 60;
  const rowGap = 46;
  const rows = Math.ceil(useCases.length / cols) || 1;

  // Cluster use cases by their primary actor so each actor's use cases sit
  // adjacent -> connection lines stay short and avoid crossing other actors' lines.
  const ucActorRank = new Map();
  for (const uc of useCases) ucActorRank.set(uc.id, actors.length);
  actors.forEach((actor, ai) => {
    for (const edge of edges) {
      if (edge.from === actor.id && ucActorRank.has(edge.to)) {
        ucActorRank.set(edge.to, Math.min(ucActorRank.get(edge.to), ai));
      }
    }
  });
  const orderedUseCases = [...useCases].sort((a, b) => (ucActorRank.get(a.id) ?? 0) - (ucActorRank.get(b.id) ?? 0));

  const innerX = 330;
  const boundaryW = Math.max(820, cols * ucW + (cols - 1) * colGap + 140);
  const boundaryH = Math.max(420, rows * ucH + (rows - 1) * rowGap + 120);
  const boundary = { x: innerX, y: top, w: boundaryW, h: boundaryH };
  W = Math.max(1280, boundary.x + boundary.w + margin);

  // Distribute actors evenly across the boundary height (centered band), instead
  // of piling them at the top, so their lines fan out symmetrically.
  const actorSpan = Math.max(0, boundaryH - actorH - 40);
  const actorGap = actors.length > 1 ? actorSpan / (actors.length - 1) : 0;
  const actorTop = top + 40 + (actors.length > 1 ? 0 : actorSpan / 2);
  actors.forEach((actor, index) => {
    positions.set(actor.id, { x: margin, y: actorTop + index * actorGap, w: actorW, h: actorH });
  });

  body.push(rect(boundary.x, boundary.y, boundary.w, boundary.h, 12, "#FFFFFF", "#CBD5E1", 1.5));
  body.push(text(boundary.x + 22, boundary.y + 34, model.system || "System boundary", 17, 800, colors.mutedText));

  orderedUseCases.forEach((useCase, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = boundary.x + 70 + col * (ucW + colGap);
    const y = boundary.y + 82 + row * (ucH + rowGap);
    positions.set(useCase.id, { x, y, w: ucW, h: ucH });
  });

  drawEdges();
  for (const actor of actors) drawActor(actor, positions.get(actor.id));
  for (const useCase of useCases) drawUseCaseOval(useCase, positions.get(useCase.id));
  return boundary.y + boundary.h + margin;
}

function renderUmlClass() {
  const cardW = 290;
  const colGap = 70;
  const rowGap = 40;
  const top = 128;

  // Per-class card height from field/method counts (must match drawClassNode slicing of 8).
  const classHeight = (n) => {
    const fields = Array.isArray(n.fields) ? n.fields.slice(0, 8) : [];
    const methods = Array.isArray(n.methods) ? n.methods.slice(0, 8) : [];
    return Math.max(122, 58 + fields.length * 22 + methods.length * 22);
  };

  // Order classes so a superclass precedes its subclasses (inheritance cluster),
  // keeping base/abstract classes top-left and their children adjacent. This makes
  // inheritance arrows short instead of spanning the whole grid.
  const inheritTo = new Map();
  const isSuper = new Set();
  for (const e of edges) {
    const lab = String(e.label || "").toLowerCase();
    if (lab.includes("继承") || lab.includes("extends") || lab.includes("父") || lab.includes("subclass")) {
      inheritTo.set(e.from, e.to); // from(subclass) -> to(superclass)
      isSuper.add(e.to);
    }
  }
  // Score: supers first (lower), then subclasses right after their super, then the rest.
  const superOrder = new Map();
  let so = 0;
  // Stable: supers in node order, but a super referenced earlier ranks earlier.
  for (const n of nodes) if (isSuper.has(n.id)) superOrder.set(n.id, so++);
  const ordered = [...nodes].sort((a, b) => {
    const ra = superOrder.has(a.id) ? superOrder.get(a.id) : 9999 + nodes.indexOf(a);
    const rb = superOrder.has(b.id) ? superOrder.get(b.id) : 9999 + nodes.indexOf(b);
    return ra - rb;
  });

  const cols = ordered.length <= 4 ? 2 : 3;
  W = Math.max(1280, margin * 2 + cols * cardW + (cols - 1) * colGap);

  // Assign row/col in cluster order, but compute Y per row from the tallest card in
  // that row so tall cards (many fields) never overlap the row below.
  const rowMaxH = new Map();
  const grid = ordered.map((n, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const h = classHeight(n);
    rowMaxH.set(row, Math.max(rowMaxH.get(row) ?? 0, h));
    return { node: n, col, row, h };
  });
  const rowY = new Map();
  let yCursor = top;
  const rowKeys = [...rowMaxH.keys()].sort((a, b) => a - b);
  for (const r of rowKeys) {
    rowY.set(r, yCursor);
    yCursor += rowMaxH.get(r) + rowGap;
  }

  grid.forEach(({ node, col, row, h }) => {
    positions.set(node.id, { x: margin + col * (cardW + colGap), y: rowY.get(row), w: cardW, h });
  });

  drawEdges({ orthogonal: true, suppressLabelsOverNodes: true });
  for (const n of ordered) drawClassNode(n, positions.get(n.id));
  return yCursor + margin;
}

function renderLayeredGraph({ entityMode = false, systemMode = false } = {}) {
  const internal = nodes.filter((n) => !n.external && !["database", "data-store", "queue"].includes(n.type));
  const data = nodes.filter((n) => ["database", "data-store", "queue"].includes(n.type));
  const external = nodes.filter((n) => n.external && !data.includes(n));
  const layerLabels = model.layerLabels || {};
  const layers = [
    { key: "internal", label: layerLabels.internal || "内部系统", nodes: internal },
    { key: "data", label: layerLabels.data || "数据与消息", nodes: data },
    { key: "external", label: layerLabels.external || "外部系统", nodes: external }
  ].filter((layer) => layer.nodes.length > 0);

  // Order nodes within each layer by their connection affinity: nodes that share many
  // edges with each other are placed adjacent, and the layer is laid out so that each
  // node sits near the column position of its cross-layer neighbors. This minimizes
  // long diagonal lines and crossings instead of scattering nodes evenly across the
  // full canvas width.
  const neighborCols = new Map();
  for (const n of nodes) neighborCols.set(n.id, []);
  const allLayers = layers;
  const layerOf = (id) => allLayers.find((l) => l.nodes.some((n) => n.id === id));
  for (const edge of edges) {
    const lf = layerOf(edge.from);
    const lt = layerOf(edge.to);
    if (lf && lt && lf.key !== lt.key) {
      neighborCols.get(edge.from).push(edge.to);
      neighborCols.get(edge.to).push(edge.from);
    }
  }
  for (const layer of layers) {
    // Sort by average column index of cross-layer neighbors (median-based placement),
    // falling back to original order to keep the sort stable.
    const posInLayer = new Map(layer.nodes.map((n, i) => [n.id, i]));
    layer.nodes.sort((a, b) => {
      const ma = median(posInLayer, neighborCols.get(a.id));
      const mb = median(posInLayer, neighborCols.get(b.id));
      if (ma === mb) return (posInLayer.get(a.id) ?? 0) - (posInLayer.get(b.id) ?? 0);
      return ma - mb;
    });
  }

  const layerH = 200;
  const top = 120;
  // A layer with many nodes wraps onto two rows so a wide layer does not stretch the
  // canvas; layers with <=5 nodes stay on a single row.
  const maxPerRow = 5;
  const widestRow = Math.max(...layers.map((l) => Math.min(l.nodes.length, maxPerRow)), 1);
  const desiredGap = 180;
  const layerGapY = 96;
  W = Math.max(1280, margin * 2 + widestRow * nodeW + Math.max(0, widestRow - 1) * desiredGap);
  const usableW = W - margin * 2;
  layers.forEach((layer, li) => {
    const rowsInLayer = Math.ceil(layer.nodes.length / maxPerRow);
    const yBase = top + li * layerH;
    body.push(rect(40, yBase - 26, W - 80, layerH + (rowsInLayer - 1) * layerGapY - 24, 12, "#FFFFFF", "#E2E8F0", 1));
    body.push(text(64, yBase, layer.label, 17, 800, colors.mutedText));
    const count = layer.nodes.length;
    const perRow = Math.min(count, maxPerRow);
    const gap = perRow > 1 ? Math.min(desiredGap, (usableW - nodeW) / (perRow - 1)) : 0;
    const rowWidth = perRow * nodeW + Math.max(0, perRow - 1) * gap;
    const startX = margin + Math.max(0, (usableW - rowWidth) / 2);
    layer.nodes.forEach((n, i) => {
      const col = i % perRow;
      const row = Math.floor(i / perRow);
      const x = startX + col * (nodeW + gap);
      const y = yBase + 36 + row * layerGapY;
      positions.set(n.id, { x, y, w: nodeW, h: nodeH });
    });
  });
  drawEdges({ orthogonal: true, suppressLabelsOverNodes: true });
  for (const n of nodes) drawNode(n, positions.get(n.id), { entityMode, systemMode });
  return Math.max(560, top + layers.length * layerH + margin);
}

function median(posMap, ids) {
  const vals = ids.map((id) => posMap.get(id)).filter((v) => typeof v === "number").sort((a, b) => a - b);
  if (vals.length === 0) return Number.MAX_SAFE_INTEGER;
  const mid = Math.floor(vals.length / 2);
  return vals.length % 2 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
}

function renderGraph({ entityMode = false, systemMode = false } = {}) {
  const cols = 4;
  nodes.forEach((n, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = margin + col * 380;
    const y = 132 + row * 190;
    const h = entityMode ? Math.max(nodeH, 70 + (Array.isArray(n.fields) ? n.fields.length * 24 : 0)) : nodeH;
    positions.set(n.id, { x, y, w: 260, h });
  });
  drawEdges();
  for (const n of nodes) drawNode(n, positions.get(n.id), { entityMode, systemMode });
  const rows = Math.ceil(nodes.length / cols);
  return Math.max(520, 132 + rows * 190 + margin);
}

function assignLevels(ns, es) {
  const incoming = new Map(ns.map((n) => [n.id, 0]));
  for (const e of es) incoming.set(e.to, (incoming.get(e.to) || 0) + 1);
  const queue = ns.filter((n) => (incoming.get(n.id) || 0) === 0).map((n) => n.id);
  const level = new Map(queue.map((id) => [id, 0]));
  while (queue.length) {
    const id = queue.shift();
    const current = level.get(id) || 0;
    for (const e of es.filter((edge) => edge.from === id)) {
      if ((level.get(e.to) ?? -1) < current + 1) level.set(e.to, current + 1);
      incoming.set(e.to, (incoming.get(e.to) || 1) - 1);
      if (incoming.get(e.to) === 0) queue.push(e.to);
    }
  }
  ns.forEach((n, i) => {
    if (!level.has(n.id)) level.set(n.id, i);
  });
  return level;
}

function buildMainPath() {
  const start = nodes.find((n) => n.type === "start") || nodes[0];
  if (!start) return [];
  const path = [];
  const visited = new Set();
  let current = start;
  while (current && !visited.has(current.id) && path.length < nodes.length) {
    path.push(current);
    visited.add(current.id);
    const outgoing = edges.filter((e) => e.from === current.id && !visited.has(e.to));
    const nextEdge = chooseMainEdge(outgoing);
    current = nextEdge ? byId.get(nextEdge.to) : null;
  }
  for (const n of nodes) {
    if (!visited.has(n.id) && ["end", "terminal"].includes(n.type)) path.push(n);
  }
  return path;
}

function chooseMainEdge(outgoing) {
  if (outgoing.length === 0) return null;
  const positiveLabels = new Set(["是", "yes", "y", "true", "确认", "confirmed", "通过", "success", "成功", "approved"]);
  const negativeLabels = new Set(["否", "no", "n", "false", "失败", "error", "异常", "需修改", "needs changes"]);
  const normalized = (edge) => String(edge.label || edge.condition || "").trim().toLowerCase();
  return (
    outgoing.find((e) => positiveLabels.has(normalized(e)) && !isExceptionTarget(e.to)) ||
    outgoing.find((e) => e.kind !== "error" && !negativeLabels.has(normalized(e)) && !isExceptionTarget(e.to)) ||
    outgoing.find((e) => e.kind !== "error") ||
    outgoing[0]
  );
}

function isExceptionTarget(id) {
  const n = byId.get(id);
  return Boolean(n && (n.type === "manual" || n.critical));
}

function drawFlowchartEdges() {
  const mainPath = buildMainPath();
  const mainPairs = new Set();
  for (let i = 0; i < mainPath.length - 1; i += 1) {
    mainPairs.add(`${mainPath[i].id}->${mainPath[i + 1].id}`);
  }
  for (const e of edges) {
    const a = positions.get(e.from);
    const b = positions.get(e.to);
    if (!a || !b) continue;
    const mainEdge = mainPairs.has(`${e.from}->${e.to}`);
    const stroke = e.kind === "error" ? colors.error : e.kind === "data" ? colors.data : colors.line;
    const dash = e.kind === "async" ? "8 8" : "";
    const label = e.label || e.condition || "";
    if (mainEdge) {
      const start = flowAnchor(e.from, e.to, "bottom");
      const end = flowAnchor(e.to, e.from, "top");
      const x = start.x;
      body.push(line(x, start.y, end.x, end.y, stroke, 2.8, dash, true, e.kind === "error"));
      body.push(edgeText(x + 18, start.y + (end.y - start.y) / 2 - 8, label, e.kind === "error"));
    } else {
      const start = flowAnchor(e.from, e.to, "right");
      const end = flowAnchor(e.to, e.from, "left");
      const midX = start.x + 82;
      const points = `${start.x},${start.y} ${midX},${start.y} ${midX},${end.y} ${end.x},${end.y}`;
      body.push(polyline(points, stroke, 2.4, dash, true, e.kind === "error"));
      body.push(edgeText(midX + 12, start.y + (end.y - start.y) / 2 - 8, label, e.kind === "error"));
    }
  }
}

function flowAnchor(id, otherId, side) {
  const p = positions.get(id);
  const n = byId.get(id);
  if (!p) return { x: 0, y: 0 };
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  if (n?.type === "decision") {
    const r = decisionRadius(p);
    if (side === "top") return { x: cx, y: cy - r };
    if (side === "bottom") return { x: cx, y: cy + r };
    if (side === "left") return { x: cx - r, y: cy };
    if (side === "right") return { x: cx + r, y: cy };
  }
  if (side === "top") return { x: cx, y: p.y };
  if (side === "bottom") return { x: cx, y: p.y + p.h };
  if (side === "left") return { x: p.x, y: cy };
  if (side === "right") return { x: p.x + p.w, y: cy };
  const other = positions.get(otherId);
  return other ? anchor(p, other) : { x: cx, y: cy };
}

function drawEdges(options = {}) {
  for (const e of edges) {
    const a = positions.get(e.from);
    const b = positions.get(e.to);
    if (!a || !b) continue;
    const start = anchor(a, b);
    const end = anchor(b, a);
    const stroke = e.kind === "error" ? colors.error : e.kind === "data" ? colors.data : colors.line;
    const dash = e.kind === "async" || e.kind === "dependency" ? "8 8" : "";
    const label = e.label || e.condition || "";
    if (options.orthogonal) {
      const midX = (start.x + end.x) / 2;
      body.push(polyline(`${start.x},${start.y} ${midX},${start.y} ${midX},${end.y} ${end.x},${end.y}`, stroke, 2.4, dash, true));
      if (!options.suppressLabelsOverNodes) body.push(labelBox(midX - 82, (start.y + end.y) / 2 - 26, 164, label, e.kind === "error"));
      else body.push(edgeLabel(midX - 72, Math.min(start.y, end.y) + Math.abs(end.y - start.y) / 2 - 16, 144, label, e.kind === "error"));
    } else {
      const midX = (start.x + end.x) / 2;
      const midY = (start.y + end.y) / 2;
      body.push(line(start.x, start.y, end.x, end.y, stroke, 2.6, dash, true));
      body.push(labelBox(midX - 82, midY - 26, 164, label, e.kind === "error"));
    }
  }
}

function drawSparseOverviewEdges() {
  const allowed = edges.slice(0, 8);
  for (const e of allowed) {
    const a = positions.get(e.from);
    const b = positions.get(e.to);
    if (!a || !b) continue;
    const fromNode = byId.get(e.from);
    const toNode = byId.get(e.to);
    const sameGroup = fromNode?.group && fromNode.group === toNode?.group;
    const stroke = e.kind === "error" ? colors.error : e.kind === "data" ? colors.data : colors.line;
    const start = anchor(a, b);
    const end = anchor(b, a);
    if (!sameGroup && !isAdjacentOverviewConnection(start, end)) {
      continue;
    }
    const midX = (start.x + end.x) / 2;
    body.push(polyline(`${start.x},${start.y} ${midX},${start.y} ${midX},${end.y} ${end.x},${end.y}`, stroke, 2.1, e.kind === "async" ? "8 8" : "", true));
    body.push(edgeLabel(midX - 68, (start.y + end.y) / 2 - 15, 136, e.label || "", false));
  }
}

function drawNode(n, p, opts = {}) {
  if (!p) return;
  const style = nodeStyle(n);
  if (n.type === "decision") {
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const r = decisionRadius(p);
    body.push(`<rect x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" rx="6" transform="rotate(45 ${cx} ${cy})" fill="${style.fill}" stroke="${style.stroke}" stroke-width="2"/>`);
    body.push(wrappedText(cx - 92, cy - 12, 184, n.label, 16, 700, colors.text));
    return;
  }
  body.push(rect(p.x, p.y, p.w, p.h, n.type === "start" || n.type === "end" || n.type === "terminal" ? 36 : 10, style.fill, style.stroke, 2));
  const titleY = p.y + 30;
  body.push(wrappedText(p.x + 18, titleY, p.w - 36, n.label, 17, 700, colors.text));
  if (n.description) body.push(wrappedText(p.x + 18, p.y + 58, p.w - 36, n.description, 14, 400, colors.mutedText));
  if (opts.entityMode && Array.isArray(n.fields)) {
    let y = p.y + 68;
    body.push(line(p.x, p.y + 54, p.x + p.w, p.y + 54, style.stroke, 1.4, "", false));
    for (const field of n.fields.slice(0, 8)) {
      body.push(text(p.x + 18, y, String(field), 14, 400, colors.mutedText));
      y += 24;
    }
  }
}

function drawActor(n, p) {
  if (!p) return;
  const cx = p.x + p.w / 2;
  body.push(`<circle cx="${cx}" cy="${p.y + 16}" r="12" fill="#FFFFFF" stroke="${colors.line}" stroke-width="2"/>`);
  body.push(line(cx, p.y + 28, cx, p.y + 50, colors.line, 2, "", false));
  body.push(line(cx - 22, p.y + 38, cx + 22, p.y + 38, colors.line, 2, "", false));
  body.push(line(cx, p.y + 50, cx - 20, p.y + 72, colors.line, 2, "", false));
  body.push(line(cx, p.y + 50, cx + 20, p.y + 72, colors.line, 2, "", false));
  body.push(wrappedText(p.x, p.y + 102, p.w, n.label, 14, 800, colors.text));
}

function drawUseCaseOval(n, p) {
  if (!p) return;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  body.push(`<ellipse cx="${cx}" cy="${cy}" rx="${p.w / 2}" ry="${p.h / 2}" fill="${colors.primaryFill}" stroke="${colors.primary}" stroke-width="2"/>`);
  body.push(wrappedText(p.x + 30, cy + 5, p.w - 60, n.label, 15, 800, colors.text));
}

function drawClassNode(n, p) {
  if (!p) return;
  const fields = Array.isArray(n.fields) ? n.fields : [];
  const methods = Array.isArray(n.methods) ? n.methods : [];
  body.push(rect(p.x, p.y, p.w, p.h, 4, "#FFFFFF", colors.primary, 2));
  body.push(rect(p.x, p.y, p.w, 42, 4, colors.primaryFill, colors.primary, 2));
  body.push(wrappedText(p.x + 16, p.y + 27, p.w - 32, n.label, 16, 800, colors.text));
  let y = p.y + 64;
  for (const field of fields.slice(0, 8)) {
    body.push(text(p.x + 16, y, String(field), 13, 500, colors.mutedText));
    y += 22;
  }
  body.push(line(p.x, y - 10, p.x + p.w, y - 10, colors.primary, 1.2, "", false));
  for (const method of methods.slice(0, 8)) {
    body.push(text(p.x + 16, y + 10, String(method), 13, 500, colors.mutedText));
    y += 22;
  }
}

function nodeStyle(n) {
  if (n.type === "decision") return { fill: colors.decisionFill, stroke: colors.decision };
  if (n.type === "database" || n.type === "data-store" || n.type === "entity") return { fill: colors.dataFill, stroke: colors.data };
  if (n.type === "external" || n.external) return { fill: colors.externalFill, stroke: colors.external };
  if (n.type === "manual") return { fill: colors.manualFill, stroke: colors.manual };
  if (n.critical) return { fill: colors.errorFill, stroke: colors.error };
  return { fill: colors.primaryFill, stroke: colors.primary };
}

function anchor(a, b) {
  const acx = a.x + a.w / 2;
  const acy = a.y + a.h / 2;
  const bcx = b.x + b.w / 2;
  const bcy = b.y + b.h / 2;
  if (Math.abs(bcx - acx) > Math.abs(bcy - acy)) {
    return { x: bcx > acx ? a.x + a.w : a.x, y: acy };
  }
  return { x: acx, y: bcy > acy ? a.y + a.h : a.y };
}

function groupBy(items, fn) {
  const map = new Map();
  for (const item of items) {
    const key = fn(item);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return map;
}

function rect(x, y, w, h, rx, fill, stroke, sw) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}

function line(x1, y1, x2, y2, stroke, sw, dash, arrow, error = false) {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ""}${arrow ? ` marker-end="url(#${error ? "arrow-error" : "arrow"})"` : ""}/>`;
}

function polyline(points, stroke, sw, dash, arrow, error = false) {
  return `<polyline points="${points}" fill="none" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ""}${arrow ? ` marker-end="url(#${error ? "arrow-error" : "arrow"})"` : ""}/>`;
}

function text(x, y, value, size, weight, fill) {
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(value)}</text>`;
}

function wrappedText(x, y, width, value, size, weight, fill) {
  const charsPerLine = Math.max(6, Math.floor(width / (size * 0.62)));
  const lines = wrap(String(value), charsPerLine).slice(0, 4);
  const tspans = lines.map((lineText, i) => `<tspan x="${x}" dy="${i === 0 ? 0 : size + 5}">${esc(lineText)}</tspan>`).join("");
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}">${tspans}</text>`;
}

function labelBox(x, y, w, value, error = false) {
  if (!value) return "";
  const fill = error ? colors.errorFill : "#FFFFFF";
  const stroke = error ? colors.error : "#CBD5E1";
  return `${rect(x, y, w, 34, 8, fill, stroke, 1)}${wrappedText(x + 10, y + 22, w - 20, value, 13, 600, colors.text)}`;
}

function edgeLabel(x, y, w, value, error = false) {
  if (!value) return "";
  const fill = error ? colors.errorFill : "#F8FAFC";
  const stroke = error ? colors.error : "#CBD5E1";
  return `${rect(x, y, w, 30, 7, fill, stroke, 1)}${wrappedText(x + 8, y + 20, w - 16, value, 12, 600, colors.mutedText)}`;
}

function edgeText(x, y, value, error = false) {
  if (!value) return "";
  const fill = error ? colors.error : colors.mutedText;
  const width = Math.max(36, Math.min(150, String(value).length * 15 + 18));
  return `${rect(x - 4, y - 15, width, 26, 4, colors.canvas, colors.canvas, 0)}${text(x + 4, y + 4, value, 14, 700, fill)}`;
}

function decisionRadius(p) {
  return Math.min(82, Math.max(62, Math.min(p.w, p.h) * 0.82));
}

function isAdjacentOverviewConnection(start, end) {
  const dx = Math.abs(start.x - end.x);
  const dy = Math.abs(start.y - end.y);
  return dx <= 620 && dy <= 190;
}

function wrap(value, max) {
  const tokens = value.includes(" ") ? value.split(/\s+/) : value.split("");
  const lines = [];
  let lineValue = "";
  for (const token of tokens) {
    const candidate = value.includes(" ") ? `${lineValue} ${token}`.trim() : `${lineValue}${token}`;
    if (candidate.length > max && lineValue) {
      lines.push(lineValue);
      lineValue = token;
    } else {
      lineValue = candidate;
    }
  }
  if (lineValue) lines.push(lineValue);
  return lines;
}

function normalizedItems(keys = ["items"]) {
  for (const key of keys) {
    if (Array.isArray(model[key]) && model[key].length) return model[key];
  }
  if (nodes.length) return nodes;
  return [];
}

function normalizeList(value) {
  if (Array.isArray(value)) return value.filter((item) => item != null && String(item).trim() !== "");
  if (value == null || String(value).trim() === "") return [];
  return [value];
}

function groupRoadmapItems(items) {
  const groups = groupBy(items, (item) => item.phase || item.release || item.group || "Now");
  return Array.from(groups.entries()).map(([key, groupedItems]) => ({
    id: key,
    label: key,
    items: groupedItems
  }));
}

function groupFishboneCategories(ns) {
  const groups = groupBy(ns, (node) => node.group || node.category || "Cause");
  return Array.from(groups.entries()).map(([key, groupedNodes]) => ({
    label: key,
    causes: groupedNodes.map((node) => node.label)
  }));
}

function taskDateRange(tasks) {
  const now = Date.now();
  const starts = tasks.map((task, index) => parseDateValue(task.start, now + index * 86400000));
  const ends = tasks.map((task, index) => parseDateValue(task.end, now + (index + 1) * 86400000));
  const min = Math.min(...starts, now);
  const max = Math.max(...ends, now + Math.max(1, tasks.length) * 86400000);
  return { min, max: max <= min ? min + 86400000 : max };
}

function parseDateValue(value, fallback) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const time = Date.parse(String(value || ""));
  return Number.isFinite(time) ? time : fallback;
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
