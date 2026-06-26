#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const root = process.argv[2];
const output = process.argv[3];
const maxFiles = Number(process.env.STANDARD_DIAGRAM_MAX_SCAN_FILES || 800);
const maxDepth = Number(process.env.STANDARD_DIAGRAM_MAX_SCAN_DEPTH || 8);
const maxFileBytes = Number(process.env.STANDARD_DIAGRAM_MAX_FILE_BYTES || 512 * 1024);

if (!root || !output) {
  console.error("Usage: node scripts/extract-code-diagram-model.mjs <repo-or-src-dir> <output.json>");
  process.exit(2);
}

const absRoot = path.resolve(root);
const files = walk(absRoot, 0).filter(isSourceFile);
const packageJson = readPackageJson(absRoot);
const nodeMap = new Map();
const edgeMap = new Map();

const rootName = packageJson?.name || path.basename(absRoot);
addNode(rootName, "system", titleCase(rootName));

for (const file of files) {
  const rel = path.relative(absRoot, file);
  const text = safeRead(file);
  const moduleId = moduleName(rel);
  const moduleType = classifyModule(rel, text);

  if (shouldRepresentModule(rel, moduleType)) {
    addNode(moduleId, moduleTypeToNodeType(moduleType), humanizeModule(moduleId));
    addEdge(rootName, moduleId, "contains", "dependency");
  }

  for (const dep of extractImports(text)) {
    const target = classifyDependency(dep, packageJson);
    if (!target) continue;
    addNode(target.id, target.type, target.label, target.external);
    addEdge(shouldRepresentModule(rel, moduleType) ? moduleId : rootName, target.id, target.labelEdge, target.kind);
  }

  for (const route of extractRoutes(text, rel)) {
    const routeId = `api:${route.method}:${route.path}`;
    addNode(routeId, "service", `${route.method} ${route.path}`);
    addEdge(rootName, routeId, "exposes API", "dependency");
  }

  for (const external of detectExternalSystems(text)) {
    addNode(external.id, external.type, external.label, true);
    addEdge(shouldRepresentModule(rel, moduleType) ? moduleId : rootName, external.id, external.edge, external.kind);
  }
}

for (const dep of packageSignals(packageJson)) {
  addNode(dep.id, dep.type, dep.label, true);
  addEdge(rootName, dep.id, dep.edge, dep.kind);
}

const model = {
  title: `${titleCase(rootName)} service dependency diagram`,
  diagramType: "service-dependency",
  direction: "LR",
  nodes: Array.from(nodeMap.values()).slice(0, 24),
  edges: Array.from(edgeMap.values()).slice(0, 36)
};

fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
fs.writeFileSync(output, `${JSON.stringify(model, null, 2)}\n`);
console.log(`Wrote ${output}: ${model.nodes.length} nodes, ${model.edges.length} edges`);

function walk(dir, depth) {
  if (depth > maxDepth) return [];
  const ignored = new Set([
    "node_modules",
    ".git",
    "dist",
    "build",
    ".next",
    "coverage",
    "unpackage",
    "vendor",
    ".env",
    ".vercel",
    ".netlify",
    ".serverless",
    ".sst",
    ".aws",
    ".ssh",
    "secrets",
    "secret",
    "private",
    "certs",
    "credentials"
  ]);
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (out.length >= maxFiles) break;
    if (ignored.has(entry.name) || isSensitiveName(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, depth + 1));
    else if (isReasonableFile(full)) out.push(full);
  }
  return out.slice(0, maxFiles);
}

function isSourceFile(file) {
  return /\.(mjs|cjs|js|jsx|ts|tsx|vue|svelte|py|go|java|kt|rs|rb|php)$/.test(file);
}

function safeRead(file) {
  try {
    if (!isReasonableFile(file)) return "";
    return fs.readFileSync(file, "utf8");
  } catch {
    return "";
  }
}

function isReasonableFile(file) {
  try {
    return fs.statSync(file).size <= maxFileBytes;
  } catch {
    return false;
  }
}

function isSensitiveName(name) {
  return /(^\.env|secret|credential|private[-_]?key|\.pem$|\.key$|\.p12$|\.pfx$|id_rsa|id_ed25519)/i.test(name);
}

function readPackageJson(dir) {
  const file = path.join(dir, "package.json");
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

function moduleName(rel) {
  const parts = rel.split(path.sep);
  if (parts.includes("api")) return `api:${trimExt(parts.slice(parts.indexOf("api") + 1).join("/"))}`;
  if (parts.includes("routes")) return `route:${trimExt(parts.slice(parts.indexOf("routes") + 1).join("/"))}`;
  if (parts.includes("controllers")) return `controller:${trimExt(parts.slice(parts.indexOf("controllers") + 1).join("/"))}`;
  if (parts.includes("services")) return `service:${trimExt(parts.slice(parts.indexOf("services") + 1).join("/"))}`;
  if (parts.includes("workers")) return `worker:${trimExt(parts.slice(parts.indexOf("workers") + 1).join("/"))}`;
  if (parts.includes("jobs")) return `job:${trimExt(parts.slice(parts.indexOf("jobs") + 1).join("/"))}`;
  if (parts.includes("lib")) return `lib:${trimExt(parts.slice(parts.indexOf("lib") + 1).join("/"))}`;
  return `module:${trimExt(rel)}`;
}

function trimExt(value) {
  return value.replace(/\.(mjs|cjs|js|jsx|ts|tsx|vue|svelte|py|go|java|kt|rs|rb|php)$/, "");
}

function classifyModule(rel, text) {
  const lower = rel.toLowerCase();
  if (/pages\/api|app\/api|\/api\/|routes|controllers|handler/.test(lower)) return "api";
  if (/workers|jobs|cron|consumer|subscriber|queue/.test(lower)) return "worker";
  if (/services|domain|usecases/.test(lower)) return "service";
  if (/db|database|repository|dao|model/.test(lower) || hasRuntimeSignal(text, ["prisma", "sequelize", "typeorm", "knex", "supabase"])) return "database-adapter";
  if (/client|adapter|integrations?/.test(lower)) return "adapter";
  return "module";
}

function shouldRepresentModule(rel, moduleType) {
  if (["api", "worker", "service", "database-adapter", "adapter"].includes(moduleType)) return true;
  return rel.split(path.sep).length <= 2 && !/test|spec|style|types?/.test(rel.toLowerCase());
}

function moduleTypeToNodeType(moduleType) {
  if (moduleType === "database-adapter") return "database";
  if (moduleType === "worker") return "service";
  if (moduleType === "adapter") return "external";
  return "service";
}

function extractImports(text) {
  const imports = new Set();
  const patterns = [
    /import\s+(?:[^'"]+\s+from\s+)?['"]([^'"]+)['"]/g,
    /require\(\s*['"]([^'"]+)['"]\s*\)/g,
    /from\s+['"]([^'"]+)['"]/g
  ];
  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(text))) imports.add(match[1]);
  }
  return imports;
}

function classifyDependency(dep, pkg) {
  if (dep.startsWith(".")) return null;
  const name = dep.startsWith("@") ? dep.split("/").slice(0, 2).join("/") : dep.split("/")[0];
  const known = externalCatalog(name);
  if (known) return known;
  const deps = { ...(pkg?.dependencies || {}), ...(pkg?.devDependencies || {}) };
  if (deps[name] && isArchitecturalPackage(name)) {
    return { id: `pkg:${name}`, label: titleCase(name), type: "external", external: true, labelEdge: "uses package", kind: "dependency" };
  }
  return null;
}

function extractRoutes(text, rel) {
  const routes = [];
  const express = /\.(get|post|put|patch|delete)\(\s*['"`]([^'"`]+)['"`]/gi;
  let match;
  while ((match = express.exec(text))) routes.push({ method: match[1].toUpperCase(), path: match[2] });
  const nextApi = rel.match(/(?:pages|app)[/\\]api[/\\](.+)$/);
  if (nextApi) routes.push({ method: "API", path: `/${trimExt(nextApi[1]).replace(/\/route$/, "").replace(/index$/, "")}` });
  return routes;
}

function detectExternalSystems(text) {
  const found = [];
  const checks = [
    [/process\.env\.[A-Z0-9_]*STRIPE|STRIPE_[A-Z0-9_]+|new\s+Stripe\b/i, "stripe", "external", "Stripe", "uses payment API", "dependency"],
    [/process\.env\.[A-Z0-9_]*OPENAI|OPENAI_[A-Z0-9_]+|new\s+OpenAI\b/i, "openai", "external", "OpenAI", "uses AI API", "dependency"],
    [/process\.env\.[A-Z0-9_]*ANTHROPIC|ANTHROPIC_[A-Z0-9_]+|new\s+Anthropic\b/i, "anthropic", "external", "Anthropic", "uses AI API", "dependency"],
    [/process\.env\.[A-Z0-9_]*SUPABASE|SUPABASE_[A-Z0-9_]+|createClient\([^)]*supabase/i, "supabase", "database", "Supabase", "reads/writes", "data"],
    [/process\.env\.[A-Z0-9_]*REDIS|REDIS_[A-Z0-9_]+|new\s+Redis\b/i, "redis", "database", "Redis", "reads/writes cache", "data"],
    [/process\.env\.[A-Z0-9_]*(AWS|S3)|AWS_[A-Z0-9_]+|S3_[A-Z0-9_]+|new\s+S3Client\b/i, "aws", "external", "AWS", "uses cloud service", "dependency"],
    [/process\.env\.[A-Z0-9_]*(LARK|FEISHU)|LARK_[A-Z0-9_]+|FEISHU_[A-Z0-9_]+|new\s+Client\([^)]*(lark|feishu)/i, "feishu", "external", "Feishu/Lark", "uses Feishu API", "dependency"],
    [/process\.env\.[A-Z0-9_]*KAFKA|KAFKA_[A-Z0-9_]+|new\s+Kafka\b/i, "kafka", "queue", "Kafka", "publishes/consumes events", "async"],
    [/process\.env\.[A-Z0-9_]*(RABBIT|AMQP)|RABBITMQ_[A-Z0-9_]+|AMQP_[A-Z0-9_]+|connect\([^)]*amqp/i, "rabbitmq", "queue", "RabbitMQ", "publishes/consumes events", "async"],
    [/process\.env\.[A-Z0-9_]*SQS|SQS_[A-Z0-9_]+|new\s+SQSClient\b/i, "sqs", "queue", "SQS", "publishes/consumes events", "async"]
  ];
  for (const [regex, id, type, label, edge, kind] of checks) {
    if (regex.test(text)) found.push({ id: `external:${id}`, type, label, edge, kind });
  }
  return found;
}

function hasRuntimeSignal(text, names) {
  return names.some((name) => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:import\\s+[^;]*['"]${escaped}['"]|require\\(\\s*['"]${escaped}['"]\\s*\\)|new\\s+${titleCase(name).replace(/\s/g, "")}\\b|process\\.env\\.[A-Z0-9_]*${name.toUpperCase()})`).test(text);
  });
}

function packageSignals(pkg) {
  if (!pkg) return [];
  const deps = Object.keys({ ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) });
  return deps.map(externalCatalog).filter(Boolean);
}

function externalCatalog(name) {
  const catalog = new Map([
    ["@prisma/client", ["external:database", "database", "Database", "reads/writes", "data"]],
    ["prisma", ["external:database", "database", "Database", "reads/writes", "data"]],
    ["sequelize", ["external:database", "database", "Database", "reads/writes", "data"]],
    ["typeorm", ["external:database", "database", "Database", "reads/writes", "data"]],
    ["knex", ["external:database", "database", "Database", "reads/writes", "data"]],
    ["redis", ["external:redis", "database", "Redis", "reads/writes cache", "data"]],
    ["ioredis", ["external:redis", "database", "Redis", "reads/writes cache", "data"]],
    ["@supabase/supabase-js", ["external:supabase", "database", "Supabase", "reads/writes", "data"]],
    ["stripe", ["external:stripe", "external", "Stripe", "uses payment API", "dependency"]],
    ["openai", ["external:openai", "external", "OpenAI", "uses AI API", "dependency"]],
    ["@anthropic-ai/sdk", ["external:anthropic", "external", "Anthropic", "uses AI API", "dependency"]],
    ["axios", ["external:http", "external", "External HTTP APIs", "calls HTTP API", "dependency"]],
    ["got", ["external:http", "external", "External HTTP APIs", "calls HTTP API", "dependency"]],
    ["@larksuiteoapi/node-sdk", ["external:feishu", "external", "Feishu/Lark", "uses Feishu API", "dependency"]],
    ["@larksuite/cli", ["external:feishu", "external", "Feishu/Lark", "uses Feishu API", "dependency"]],
    ["bullmq", ["external:queue", "queue", "Job Queue", "publishes/consumes jobs", "async"]],
    ["amqplib", ["external:rabbitmq", "queue", "RabbitMQ", "publishes/consumes events", "async"]],
    ["kafkajs", ["external:kafka", "queue", "Kafka", "publishes/consumes events", "async"]]
  ]);
  const item = catalog.get(name);
  if (!item) return null;
  const [id, type, label, labelEdge, kind] = item;
  return { id, type, label, external: true, labelEdge, kind, edge: labelEdge };
}

function isArchitecturalPackage(name) {
  return /(sdk|client|database|db|queue|redis|kafka|rabbit|stripe|openai|supabase|lark|feishu|aws|s3|mail|sms)/i.test(name);
}

function addNode(id, type, label, external = false) {
  if (!id || nodeMap.has(id)) return;
  nodeMap.set(id, { id, type, label, ...(external ? { external: true } : {}) });
}

function addEdge(from, to, label, kind = "dependency") {
  if (!from || !to || from === to) return;
  const key = `${from}->${to}:${label}`;
  if (edgeMap.has(key)) return;
  edgeMap.set(key, { from, to, label, kind });
}

function humanizeModule(id) {
  return id
    .replace(/^(api|route|controller|service|worker|job|lib|module):/, "")
    .split(/[/-]/)
    .filter(Boolean)
    .map(titleCase)
    .join(" / ");
}

function titleCase(value) {
  return String(value)
    .replace(/^@/, "")
    .replace(/[-_/]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
