#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const skillDir = path.resolve(__dirname, "..");

const args = parseArgs(process.argv.slice(2));

if (!args.model) {
  usage();
  process.exit(2);
}

const modelPath = path.resolve(args.model);
const model = JSON.parse(fs.readFileSync(modelPath, "utf8"));
const effectiveDiagramType = normalizeDiagramType(model.diagramType);
const boundConnectors = shouldUseBoundConnectors(model, args);
const token = args.token || process.env.FEISHU_WHITEBOARD_TOKEN || process.env.WHITEBOARD_TOKEN || "";
const write = args.write !== false;
const preview = args.preview !== false;
const convertRaw = args.raw !== false;
const connectorCheck = args.connectorCheck !== false;
const workdir = path.resolve(args.outDir || fs.mkdtempSync(path.join(os.tmpdir(), "standard-feishu-diagram-")));
fs.mkdirSync(workdir, { recursive: true });
let whiteboardCli = "";

const base = safeBaseName(modelPath);
const svgPath = path.join(workdir, `${base}.svg`);
const mermaidPath = path.join(workdir, `${base}.mmd`);
const plantumlPath = path.join(workdir, `${base}.puml`);
const rawPath = path.join(workdir, `${base}.whiteboard.json`);
const queryRawDir = path.join(workdir, "query-raw");
const previewDir = path.join(workdir, "preview");
fs.mkdirSync(previewDir, { recursive: true });

run("node", [path.join(__dirname, "lint-diagram-model.mjs"), modelPath], { cwd: skillDir });
if (boundConnectors) {
  if (effectiveDiagramType === "swimlane") {
    run("node", [path.join(__dirname, "render-feishu-plantuml.mjs"), modelPath, plantumlPath], { cwd: skillDir });
  } else {
    run("node", [path.join(__dirname, "render-feishu-mermaid.mjs"), modelPath, mermaidPath], { cwd: skillDir });
  }
} else {
  run("node", [path.join(__dirname, "render-feishu-svg.mjs"), modelPath, svgPath], { cwd: skillDir });
}

let pngPath = "";
if (preview && !boundConnectors) {
  whiteboardCli = whiteboardCli || findLocalWhiteboardCli();
  const result = spawnSync(whiteboardCli, ["-i", svgPath, "-o", path.join(workdir, `${base}.png`), "-f", "svg"], {
    cwd: skillDir,
    encoding: "utf8",
    stdio: "pipe"
  });
  if (result.status === 0) {
    pngPath = path.join(workdir, `${base}.png`);
    process.stdout.write(result.stdout || "");
  } else {
    console.warn("WARN: Preview render failed. Continuing with SVG only.");
    if (result.stderr) console.warn(result.stderr.trim());
  }
}

if (convertRaw && !boundConnectors) {
  whiteboardCli = whiteboardCli || findLocalWhiteboardCli();
  run(whiteboardCli, ["-i", svgPath, "--to", "openapi", "--format", "json"], {
    cwd: skillDir,
    stdoutFile: rawPath
  });
  if (connectorCheck) {
    const checkArgs = [path.join(__dirname, "check-whiteboard-connectors.mjs"), rawPath];
    if (args.requireBoundConnectors) checkArgs.push("--require-bound");
    run("node", checkArgs, { cwd: skillDir });
  }
}

let wrote = false;
if (write) {
  if (!convertRaw && !boundConnectors) {
    console.error("ERROR: Cannot write to Feishu with --skip-raw/--svg-only. Remove that option to convert SVG to whiteboard raw JSON.");
    process.exit(2);
  }
  if (!token) {
    console.error("ERROR: Missing whiteboard token. Pass --token <whiteboard-token> or set FEISHU_WHITEBOARD_TOKEN.");
    process.exit(2);
  }
  if (!args.overwrite) {
    console.error("ERROR: Writing to Feishu overwrites the target whiteboard. Pass --overwrite to confirm.");
    process.exit(2);
  }
  if (!commandExists("lark-cli")) {
    console.error("ERROR: lark-cli is not installed. Run: npm install -g @larksuite/cli");
    process.exit(1);
  }
  const idempotentToken = args.idempotentToken || `${Date.now()}`;
  if (boundConnectors) {
    const sourcePath = effectiveDiagramType === "swimlane" ? plantumlPath : mermaidPath;
    const inputFormat = effectiveDiagramType === "swimlane" ? "plantuml" : "mermaid";
    run("lark-cli", [
      "whiteboard",
      "+update",
      "--whiteboard-token",
      token,
      "--source",
      `@${path.basename(sourcePath)}`,
      "--input_format",
      inputFormat,
      "--idempotent-token",
      idempotentToken,
      "--overwrite",
      "--as",
      "user"
    ], { cwd: path.dirname(sourcePath) });
  } else {
    run("lark-cli", [
      "whiteboard",
      "+update",
      "--whiteboard-token",
      token,
      "--source",
      `@${path.basename(rawPath)}`,
      "--input_format",
      "raw",
      "--idempotent-token",
      idempotentToken,
      "--overwrite",
      "--as",
      "user"
    ], { cwd: path.dirname(rawPath) });
  }
  wrote = true;

  if (boundConnectors && connectorCheck) {
    fs.mkdirSync(queryRawDir, { recursive: true });
    runWithRetry("lark-cli", [
      "whiteboard",
      "+query",
      "--whiteboard-token",
      token,
      "--output_as",
      "raw",
      "--output",
      ".",
      "--overwrite",
      "--as",
      "user"
    ], { cwd: queryRawDir, attempts: 4, delayMs: 1800 });
    const queriedRaw = findFirstJson(queryRawDir);
    if (queriedRaw) {
      const checkArgs = [path.join(__dirname, "check-whiteboard-connectors.mjs"), queriedRaw];
      if (args.requireBoundConnectors !== false) checkArgs.push("--require-bound");
      run("node", checkArgs, { cwd: skillDir });
    }
  }

  if (args.queryImage !== false) {
    fs.mkdirSync(previewDir, { recursive: true });
    const query = spawnSync("lark-cli", [
      "whiteboard",
      "+query",
      "--whiteboard-token",
      token,
      "--output_as",
      "image",
      "--output",
      ".",
      "--as",
      "user"
    ], { cwd: previewDir, encoding: "utf8", stdio: "pipe" });
    if (query.status === 0) {
      process.stdout.write(query.stdout || "");
    } else {
      console.warn("WARN: Feishu image query failed after update.");
      if (query.stderr) console.warn(query.stderr.trim());
    }
  }
}

const summary = {
  model: modelPath,
  workdir,
  svg: svgPath,
  mermaid: boundConnectors ? mermaidPath : null,
  plantuml: boundConnectors && effectiveDiagramType === "swimlane" ? plantumlPath : null,
  whiteboardRaw: rawPath,
  queriedWhiteboardRaw: boundConnectors && wrote ? findFirstJson(queryRawDir) : null,
  previewPng: pngPath || null,
  wroteToFeishu: wrote,
  whiteboardToken: wrote ? redactToken(token) : null,
  previewDir: wrote ? previewDir : null
};

console.log(JSON.stringify(summary, null, 2));

function parseArgs(argv) {
  const parsed = {
    write: false,
    preview: true,
    queryImage: true
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--token") parsed.token = argv[++i];
    else if (arg === "--out-dir") parsed.outDir = argv[++i];
    else if (arg === "--idempotent-token") parsed.idempotentToken = argv[++i];
    else if (arg === "--write") parsed.write = true;
    else if (arg === "--overwrite") parsed.overwrite = true;
    else if (arg === "--no-write") parsed.write = false;
    else if (arg === "--no-preview") parsed.preview = false;
    else if (arg === "--no-query-image") parsed.queryImage = false;
    else if (arg === "--no-connector-check") parsed.connectorCheck = false;
    else if (arg === "--require-bound-connectors") parsed.requireBoundConnectors = true;
    else if (arg === "--bound-connectors") {
      parsed.boundConnectors = true;
      parsed.raw = false;
    }
    else if (arg === "--svg-route" || arg === "--no-bound-connectors") {
      parsed.boundConnectors = false;
    }
    else if (arg === "--skip-raw" || arg === "--svg-only") {
      parsed.raw = false;
      parsed.write = false;
      parsed.preview = false;
    }
    else if (arg === "--help" || arg === "-h") parsed.help = true;
    else if (!parsed.model) parsed.model = arg;
    else {
      console.error(`Unknown argument: ${arg}`);
      process.exit(2);
    }
  }
  if (parsed.help) {
    usage();
    process.exit(0);
  }
  return parsed;
}

function usage() {
  console.log(`Usage:
  node scripts/create-feishu-diagram.mjs <diagram.json> [--out-dir <dir>]
  node scripts/create-feishu-diagram.mjs <diagram.json> --write --overwrite --token <whiteboard-token>

Options:
  --token <token>             Feishu/Lark whiteboard block token. Defaults to FEISHU_WHITEBOARD_TOKEN or WHITEBOARD_TOKEN.
  --out-dir <dir>             Directory for SVG, whiteboard raw JSON, and previews.
  --idempotent-token <token>  Token for idempotent Feishu update.
  --write                     Write to Feishu. Default is local render/validation only.
  --overwrite                 Required with --write because the update replaces the target whiteboard.
  --no-write                  Only lint, render SVG, and convert to whiteboard raw JSON. This is the default.
  --no-preview                Skip local PNG preview rendering.
  --no-query-image            Skip Feishu image query after writing.
  --no-connector-check        Skip Feishu raw connector endpoint verification.
  --require-bound-connectors  Fail when generated connectors are coordinate-only.
  --bound-connectors          Force Feishu Mermaid import for object-bound connectors.
  --svg-route                 Force the older SVG/raw route. Do not use for standard flowcharts.
  --svg-only                  Only lint and render SVG. Useful when whiteboard-cli/network is unavailable.
  --skip-raw                  Alias of --svg-only.
`);
}

function run(command, commandArgs, options = {}) {
  const result = spawnSync(command, commandArgs, {
    cwd: options.cwd || process.cwd(),
    encoding: "utf8",
    stdio: options.stdoutFile ? ["ignore", "pipe", "pipe"] : "pipe"
  });
  if (options.stdoutFile && result.stdout) fs.writeFileSync(options.stdoutFile, result.stdout);
  else if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) {
    console.error(`Command failed: ${command} ${commandArgs.join(" ")}`);
    process.exit(result.status || 1);
  }
}

function runWithRetry(command, commandArgs, options = {}) {
  const attempts = options.attempts || 3;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const result = spawnSync(command, commandArgs, {
      cwd: options.cwd || process.cwd(),
      encoding: "utf8",
      stdio: "pipe"
    });
    if (result.status === 0) {
      if (result.stdout) process.stdout.write(result.stdout);
      if (result.stderr) process.stderr.write(result.stderr);
      return;
    }
    if (attempt === attempts) {
      if (result.stdout) process.stdout.write(result.stdout);
      if (result.stderr) process.stderr.write(result.stderr);
      console.error(`Command failed: ${command} ${commandArgs.join(" ")}`);
      process.exit(result.status || 1);
    }
    const delayMs = options.delayMs || 1000;
    console.warn(`WARN: Command failed, retrying in ${delayMs}ms (${attempt}/${attempts}): ${command} ${commandArgs.join(" ")}`);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, delayMs);
  }
}

function commandExists(command) {
  const result = spawnSync("sh", ["-c", `command -v ${shellQuote(command)}`], { encoding: "utf8", stdio: "ignore" });
  return result.status === 0;
}

function shellQuote(value) {
  return `'${String(value).replaceAll("'", "'\\''")}'`;
}

function safeBaseName(file) {
  return path.basename(file).replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]+/g, "-") || "diagram";
}

function findFirstJson(dir) {
  if (!fs.existsSync(dir)) return null;
  const item = fs.readdirSync(dir).find((name) => name.endsWith(".json"));
  return item ? path.join(dir, item) : null;
}

function findLocalWhiteboardCli() {
  const executable = process.platform === "win32" ? "whiteboard-cli.cmd" : "whiteboard-cli";
  const local = path.join(skillDir, "node_modules", ".bin", executable);
  if (fs.existsSync(local)) return local;
  console.error("ERROR: Missing local @larksuite/whiteboard-cli. Run npm install in this skill directory first.");
  process.exit(1);
}

function redactToken(value) {
  if (!value) return null;
  const tokenValue = String(value);
  if (tokenValue.length <= 8) return "***";
  return `${tokenValue.slice(0, 4)}...${tokenValue.slice(-4)}`;
}

function shouldUseBoundConnectors(currentModel, parsedArgs) {
  if (parsedArgs.raw === false) return parsedArgs.boundConnectors === true;
  if (parsedArgs.boundConnectors === false) return false;
  if (parsedArgs.boundConnectors === true) return true;
  const effectiveDiagramType = normalizeDiagramType(currentModel.diagramType);
  return boundConnectorTypes().includes(effectiveDiagramType);
}

function boundConnectorTypes() {
  return [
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
  ];
}

function normalizeDiagramType(type) {
  if (type === "user-critical-path" || type === "page-flow") return "flowchart";
  if (type === "interaction-flow") return "service-dependency";
  return type;
}
