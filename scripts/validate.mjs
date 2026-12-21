#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const USAGE = `Usage: node scripts/validate.mjs --schema <schema.json> --input <file-or-dir> [--quiet]

Validates every JSON file in the input against the schema. Supports the subset
of JSON Schema this repository uses: type, required, properties, items, enum,
pattern, minimum, maximum, minLength, maxLength, minItems, maxItems and
additionalProperties. Exits 1 on any invalid file.`;

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? fallback : args[index + 1];
};
const schemaPath = flag('schema');
const input = flag('input');
const quiet = args.includes('--quiet');

if (!schemaPath || !input) {
  console.error(USAGE);
  process.exit(2);
}

const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));

function collect(path) {
  if (statSync(path).isDirectory()) {
    return readdirSync(path, { withFileTypes: true }).flatMap((entry) => collect(join(path, entry.name)));
  }
  return path.endsWith('.json') ? [path] : [];
}

function typeOf(value) {
  if (Array.isArray(value)) return 'array';
  if (value === null) return 'null';
  return typeof value;
}

function check(value, spec, path, errors) {
  if (spec.type) {
    const types = Array.isArray(spec.type) ? spec.type : [spec.type];
    const actual = typeOf(value);
    const matches = types.some((type) => {
      if (type === 'integer') return typeof value === 'number' && Number.isInteger(value);
      return type === actual;
    });
    if (!matches) {
      errors.push(`${path}: expected ${types.join('|')}, got ${actual}`);
      return;
    }
  }
  if (spec.enum && !spec.enum.includes(value)) {
    errors.push(`${path}: ${JSON.stringify(value)} is not one of ${spec.enum.join(', ')}`);
  }
  if (typeof value === 'string') {
    if (spec.minLength !== undefined && value.length < spec.minLength) {
      errors.push(`${path}: shorter than ${spec.minLength}`);
    }
    if (spec.maxLength !== undefined && value.length > spec.maxLength) {
      errors.push(`${path}: longer than ${spec.maxLength}`);
    }
    if (spec.pattern && !new RegExp(spec.pattern).test(value)) {
      errors.push(`${path}: ${JSON.stringify(value)} does not match ${spec.pattern}`);
    }
  }
  if (typeof value === 'number') {
    if (spec.minimum !== undefined && value < spec.minimum) errors.push(`${path}: below ${spec.minimum}`);
    if (spec.maximum !== undefined && value > spec.maximum) errors.push(`${path}: above ${spec.maximum}`);
  }
  if (Array.isArray(value)) {
    if (spec.minItems !== undefined && value.length < spec.minItems) errors.push(`${path}: fewer than ${spec.minItems} items`);
    if (spec.maxItems !== undefined && value.length > spec.maxItems) errors.push(`${path}: more than ${spec.maxItems} items`);
    if (spec.items) value.forEach((item, index) => check(item, spec.items, `${path}[${index}]`, errors));
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const required of spec.required ?? []) {
      if (!(required in value)) errors.push(`${path}: missing required "${required}"`);
    }
    for (const [key, sub] of Object.entries(spec.properties ?? {})) {
      if (key in value) check(value[key], sub, `${path}.${key}`, errors);
    }
    if (spec.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!(key in (spec.properties ?? {}))) errors.push(`${path}: unexpected "${key}"`);
      }
    }
  }
}

let files;
try {
  files = collect(input);
} catch {
  console.error(`Cannot read ${input}`);
  process.exit(2);
}

if (files.length === 0) {
  console.error(`No JSON files in ${input}`);
  process.exit(1);
}

let bad = 0;
for (const file of files.sort()) {
  const errors = [];
  try {
    check(JSON.parse(readFileSync(file, 'utf8')), schema, file, errors);
  } catch (error) {
    errors.push(`${file}: invalid JSON (${error.message})`);
  }
  if (errors.length) {
    bad += 1;
    for (const error of errors) console.error(error);
  } else if (!quiet) {
    console.log(`ok ${file}`);
  }
}

console.log(`${files.length - bad}/${files.length} valid against ${schemaPath}`);
process.exit(bad ? 1 : 0);
