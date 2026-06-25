#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const args = parseArgs(process.argv.slice(2));

if (!args.file) {
  usage();
  process.exit(2);
}

const file = path.resolve(args.file);
const raw = JSON.parse(fs.readFileSync(file, "utf8"));
const nodes = extractNodes(raw);
const connectors = nodes.filter((node) => node && node.type === "connector");

const details = connectors.map((node) => {
  const connector = node.connector || {};
  const startBinding = bindingKeys(connector.start, connector.start_object);
  const endBinding = bindingKeys(connector.end, connector.end_object);
  const coordinateOnly = startBinding.length === 0 && endBinding.length === 0;
  const partiallyBound = startBinding.length === 0 || endBinding.length === 0;
  return {
    id: node.id || "",
    shape: connector.shape || "",
    specifiedCoordinate: connector.specified_coordinate === true,
    startBinding,
    endBinding,
    coordinateOnly,
    partiallyBound
  };
});

const coordinateOnly = details.filter((item) => item.coordinateOnly).length;
const boundLike = details.filter((item) => item.startBinding.length > 0 || item.endBinding.length > 0).length;
const fullyBound = details.filter((item) => item.startBinding.length > 0 && item.endBinding.length > 0).length;
const partiallyBound = details.filter((item) => item.partiallyBound).length;

const report = {
  file,
  connectorCount: connectors.length,
  coordinateOnlyConnectorCount: coordinateOnly,
  boundLikeConnectorCount: boundLike,
  fullyBoundConnectorCount: fullyBound,
  partiallyBoundConnectorCount: partiallyBound,
  hasOnlyCoordinateConnectors: connectors.length > 0 && coordinateOnly === connectors.length,
  hasAnyUnboundConnectors: connectors.length > 0 && (coordinateOnly > 0 || partiallyBound > 0),
  details: args.verbose ? details : undefined
};

if (args.json) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`Connector check: ${connectors.length} connector(s), ${coordinateOnly} coordinate-only, ${fullyBound} fully bound, ${partiallyBound} missing at least one bound endpoint.`);
  if (report.hasAnyUnboundConnectors) {
    console.warn("WARN: Some connectors are not fully object-bound. They may look connected, but moving a shape in Feishu may not move every line endpoint.");
  }
}

if (args.requireBound && report.hasAnyUnboundConnectors) {
  process.exit(1);
}

function extractNodes(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.nodes)) return value.nodes;
  if (Array.isArray(value?.result?.nodes)) return value.result.nodes;
  if (Array.isArray(value?.data?.nodes)) return value.data.nodes;
  if (Array.isArray(value?.data?.result?.nodes)) return value.data.result.nodes;
  throw new Error("Cannot find whiteboard nodes in raw JSON.");
}

function bindingKeys(endpoint, endpointObject) {
  const keys = [];
  if (endpoint && typeof endpoint === "object") {
    keys.push(...Object.keys(endpoint).filter((key) => key !== "position" && key !== "arrow_style"));
    if (endpoint.attached_object?.id) keys.push("attached_object.id");
  }
  if (endpointObject?.id) keys.push("endpoint_object.id");
  return Array.from(new Set(keys));
}

function parseArgs(argv) {
  const parsed = {
    json: false,
    requireBound: false,
    verbose: false
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") parsed.json = true;
    else if (arg === "--require-bound") parsed.requireBound = true;
    else if (arg === "--verbose") parsed.verbose = true;
    else if (arg === "--help" || arg === "-h") parsed.help = true;
    else if (!parsed.file) parsed.file = arg;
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
  node scripts/check-whiteboard-connectors.mjs <whiteboard-raw.json> [--require-bound] [--json] [--verbose]

Options:
  --require-bound  Exit with status 1 when every connector is coordinate-only.
  --json           Print a machine-readable report.
  --verbose        Include per-connector endpoint details in JSON output.
`);
}
