#!/usr/bin/env node
// Validate the deployment files in this repository.
//
// Checks, in order:
//   1. every YAML file parses;
//   2. every Kubernetes document has apiVersion, kind and metadata.name;
//   3. every Compose service declares an image or a build context;
//   4. every JSON file parses (Grafana dashboards and provisioning);
//   5. .env.example has no non-empty secret value;
//   6. the Kubernetes alert ConfigMap matches monitoring/prometheus/alerts.yml.
//
// Exits with status 1 and a list of problems when a check fails.

import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { parseAllDocuments } from "yaml";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const problems = [];
const skip = new Set(["node_modules", ".git", ".terraform"]);

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (skip.has(entry)) continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const files = walk(root);
const rel = (file) => path.relative(root, file);
let yamlCount = 0;
let docCount = 0;
let jsonCount = 0;

for (const file of files) {
  const name = rel(file);

  if (/\.ya?ml$/.test(name)) {
    yamlCount++;
    let docs;
    try {
      docs = parseAllDocuments(readFileSync(file, "utf8"));
    } catch (error) {
      problems.push(`${name}: YAML parse error: ${error.message}`);
      continue;
    }
    for (const doc of docs) {
      if (doc.errors.length > 0) {
        problems.push(`${name}: ${doc.errors[0].message}`);
        continue;
      }
      const value = doc.toJS();
      if (!value || typeof value !== "object") continue;
      docCount++;

      if (name.startsWith("kubernetes/")) {
        for (const key of ["apiVersion", "kind", "metadata"]) {
          if (!(key in value)) problems.push(`${name}: missing ${key}`);
        }
        if (!value.metadata?.name) problems.push(`${name}: missing metadata.name`);
      }

      if (name.startsWith("docker/") && value.services) {
        for (const [service, spec] of Object.entries(value.services)) {
          if (!spec?.image && !spec?.build) {
            problems.push(`${name}: service "${service}" has no image and no build`);
          }
          if (spec?.build && !spec.build.context) {
            problems.push(`${name}: service "${service}" has a build without a context`);
          }
        }
      }
    }
  }

  if (/\.json$/.test(name)) {
    jsonCount++;
    try {
      JSON.parse(readFileSync(file, "utf8"));
    } catch (error) {
      problems.push(`${name}: JSON parse error: ${error.message}`);
    }
  }
}

// 5. Secret values in the environment template must stay empty. The Postgres
//    password is the single exception: it is a documented local default.
const localDefaults = new Set(["POSTGRES_PASSWORD"]);
try {
  const lines = readFileSync(path.join(root, ".env.example"), "utf8").split(/\r?\n/);
  for (const line of lines) {
    if (!line || line.startsWith("#")) continue;
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);
    if (!match) continue;
    const [, key, rawValue] = match;
    if (!/(SECRET|PRIVATE_KEY|_PK|PASSWORD|API_KEY|_KEY)$/.test(key)) continue;
    if (localDefaults.has(key)) continue;
    const value = rawValue.trim().replace(/^["']|["']$/g, "");
    if (value !== "") {
      problems.push(`.env.example: ${key} must be empty (secrets stay out of the repository)`);
    }
  }
} catch (error) {
  problems.push(`.env.example: ${error.message}`);
}

// 6. The alert config is duplicated for Docker and Kubernetes. Parse both and
//    compare structurally so formatting changes cannot hide drift.
try {
  const rulesPath = path.join(root, "monitoring/prometheus/alerts.yml");
  const rulesDoc = parseAllDocuments(readFileSync(rulesPath, "utf8"))[0];
  if (!rulesDoc || rulesDoc.errors.length > 0) {
    problems.push(`monitoring/prometheus/alerts.yml: ${rulesDoc?.errors[0]?.message ?? "empty"}`);
  } else {
    const k8sDocs = parseAllDocuments(
      readFileSync(path.join(root, "kubernetes/08-monitoring.yaml"), "utf8"),
    )
      .filter((doc) => doc.errors.length === 0)
      .map((doc) => doc.toJS())
      .filter(Boolean);
    const configMap = k8sDocs.find(
      (doc) => doc.kind === "ConfigMap" && doc.metadata?.name === "prometheus-alerts",
    );
    const embedded = configMap?.data?.["alerts.yml"];
    if (typeof embedded !== "string") {
      problems.push("kubernetes/08-monitoring.yaml: missing prometheus-alerts ConfigMap");
    } else {
      const embeddedDoc = parseAllDocuments(embedded)[0];
      if (!embeddedDoc || embeddedDoc.errors.length > 0) {
        problems.push(
          `kubernetes/08-monitoring.yaml: invalid embedded alerts.yml: ${
            embeddedDoc?.errors[0]?.message ?? "empty"
          }`,
        );
      } else if (!isDeepStrictEqual(embeddedDoc.toJS(), rulesDoc.toJS())) {
        problems.push(
          "kubernetes/08-monitoring.yaml: embedded alerts.yml is out of sync with monitoring/prometheus/alerts.yml",
        );
      }
    }
  }
} catch (error) {
  problems.push(`alert sync check: ${error.message}`);
}

if (problems.length > 0) {
  console.error(`validate: ${problems.length} problem(s)`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

console.log(
  `validate: ${yamlCount} YAML file(s), ${docCount} document(s), ${jsonCount} JSON file(s), 0 problem(s)`,
);
