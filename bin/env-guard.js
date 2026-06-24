#!/usr/bin/env node

import { guard, formatReport } from '../src/index.js'

const args = process.argv.slice(2)

const flags = {
  schema: null,
  json: false,
  allowDefaults: false,
  help: false,
}

for (let i = 0; i < args.length; i++) {
  const arg = args[i]
  if (arg === '--help' || arg === '-h') {
    flags.help = true
  } else if (arg === '--json') {
    flags.json = true
  } else if (arg === '--allow-defaults') {
    flags.allowDefaults = true
  } else if ((arg === '--schema' || arg === '-s') && i + 1 < args.length) {
    flags.schema = args[++i]
  }
}

if (flags.help) {
  process.stdout.write(`
env-guard - Validate environment variables against .env.example

Usage:
  env-guard [options]
  npx env-guard

Options:
  -s, --schema <path>   Schema file (default: .env.example, .env.template, .env.schema, .env.sample)
  --allow-defaults      Treat non-empty values in schema as defaults (skip if env is missing but schema has value)
  --json                Output as JSON
  -h, --help            Show this help

Exit codes:
  0  All required variables are set
  1  One or more variables are missing
  2  Schema file not found

Examples:
  env-guard                         # Check against .env.example
  env-guard -s .env.production      # Check against custom schema
  env-guard --json                  # JSON output for CI pipelines
  env-guard --allow-defaults        # Skip vars that have defaults in schema

`)
  process.exit(0)
}

const result = guard({
  schemaPath: flags.schema ?? undefined,
  allowDefaults: flags.allowDefaults,
})

if (flags.json) {
  process.stdout.write(JSON.stringify(result, null, 2) + '\n')
} else {
  process.stdout.write(formatReport(result))
}

if (result.error) {
  process.exit(2)
} else if (!result.ok) {
  process.exit(1)
} else {
  process.exit(0)
}
