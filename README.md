# env-guard

Validate environment variables against `.env.example` at startup. Fail fast with **all** missing vars at once -- not one at a time. Zero dependencies.

```
$ env-guard
env-guard: 3 missing environment variable(s):

  - DATABASE_URL
  - REDIS_URL
  - STRIPE_SECRET_KEY

2 of 5 variables present.
```

## Why

Every Node.js developer has seen this at 2 AM:

```
Error: Missing required environment variable DATABASE_URL
```

Then you fix it, restart, and get:

```
Error: Missing required environment variable REDIS_URL
```

**env-guard** reads your `.env.example` (or `.env.template`, `.env.schema`, `.env.sample`) and checks **all** required variables at once. One command. Zero guesswork.

## Install

```bash
npm install env-guard
```

## Usage

### CLI

```bash
# Check against .env.example (auto-detected)
npx env-guard

# Custom schema file
npx env-guard --schema .env.production

# JSON output (for CI pipelines)
npx env-guard --json

# Treat schema values as defaults (skip if schema has a non-empty value)
npx env-guard --allow-defaults
```

### Programmatic

```js
import { guard } from 'env-guard'

const result = guard()

if (!result.ok) {
  console.error('Missing env vars:', result.missing)
  process.exit(1)
}
```

### CI / Pre-deploy Hook

```json
{
  "scripts": {
    "prestart": "env-guard",
    "predeploy": "env-guard --schema .env.production"
  }
}
```

## Schema File Format

env-guard reads standard `.env` file format. Every key in the schema is treated as a required variable:

```bash
# .env.example

# Database (required)
DATABASE_URL=
REDIS_URL=

# Auth (required)
JWT_SECRET=
SESSION_TTL=3600

# Optional with default (use --allow-defaults to skip these)
LOG_LEVEL=info
NODE_ENV=development
```

Supported syntax:
- `KEY=value` -- standard key-value
- `KEY=` -- required, no default
- `KEY` -- required (no equals sign)
- `export KEY=value` -- export prefix (ignored)
- `"quoted values"` and `'single quotes'` -- stripped
- `# comments` and blank lines -- ignored

## Options

| Flag | Description |
|------|-------------|
| `-s, --schema <path>` | Path to schema file (default: auto-detect `.env.example` etc.) |
| `--allow-defaults` | Treat non-empty values in schema as defaults |
| `--json` | Output as JSON |
| `-h, --help` | Show help |

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | All required variables are set |
| `1` | One or more variables are missing |
| `2` | Schema file not found |

## API

### `guard(options?)`

Returns `{ ok, missing, present, extra, error? }`.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `schemaPath` | `string` | auto-detect | Path to schema file |
| `env` | `object` | `process.env` | Environment object to validate |
| `cwd` | `string` | `process.cwd()` | Working directory |
| `allowDefaults` | `boolean` | `false` | Treat non-empty schema values as defaults |

### `parseEnvFile(content)`

Parse a `.env`-format string into a `Map<string, string>`.

### `formatReport(result)`

Format a guard result as a human-readable string.

## License

MIT
