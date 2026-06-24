import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Parse a .env-style file into a Map of key -> value (or empty string).
 * Handles comments (#), blank lines, quoted values, and export prefix.
 * @param {string} content - Raw file content
 * @returns {Map<string, string>}
 */
export function parseEnvFile(content) {
  const entries = new Map()
  for (const raw of content.split('\n')) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    // Strip optional "export " prefix
    const stripped = line.startsWith('export ') ? line.slice(7) : line

    const eqIdx = stripped.indexOf('=')
    if (eqIdx === -1) {
      // Key-only line (no value) — treat as required with no default
      entries.set(stripped.trim(), '')
      continue
    }

    const key = stripped.slice(0, eqIdx).trim()
    let value = stripped.slice(eqIdx + 1).trim()

    // Remove surrounding quotes
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }

    entries.set(key, value)
  }
  return entries
}

/**
 * @typedef {Object} GuardResult
 * @property {boolean} ok - True if all required vars are present
 * @property {string[]} missing - List of missing variable names
 * @property {string[]} present - List of present variable names
 * @property {string[]} extra - Vars in env but not in schema (informational)
 */

/**
 * Validate process.env (or a custom env object) against a schema file.
 *
 * @param {Object} [options]
 * @param {string} [options.schemaPath] - Path to schema file (default: .env.example)
 * @param {Record<string, string|undefined>} [options.env] - Env object to validate (default: process.env)
 * @param {string} [options.cwd] - Working directory (default: process.cwd())
 * @param {boolean} [options.allowDefaults] - Treat non-empty schema values as defaults (default: false)
 * @returns {GuardResult}
 */
export function guard(options = {}) {
  const cwd = options.cwd ?? process.cwd()
  const env = options.env ?? process.env
  const allowDefaults = options.allowDefaults ?? false

  const schemaPath = options.schemaPath
    ? resolve(cwd, options.schemaPath)
    : findSchemaFile(cwd)

  if (!schemaPath || !existsSync(schemaPath)) {
    const tried = options.schemaPath ?? '.env.example'
    return {
      ok: false,
      missing: [],
      present: [],
      extra: [],
      error: `Schema file not found: ${tried}`,
    }
  }

  const schema = parseEnvFile(readFileSync(schemaPath, 'utf8'))
  const missing = []
  const present = []

  for (const [key, defaultValue] of schema) {
    const envValue = env[key]
    if (envValue !== undefined && envValue !== '') {
      present.push(key)
    } else if (allowDefaults && defaultValue !== '') {
      present.push(key)
    } else {
      missing.push(key)
    }
  }

  const schemaKeys = new Set(schema.keys())
  const extra = Object.keys(env).filter(
    (k) => !schemaKeys.has(k) && !k.startsWith('npm_') && !isBuiltinEnvVar(k),
  )

  return { ok: missing.length === 0, missing, present, extra }
}

/**
 * Search for common schema file names in order of preference.
 * @param {string} cwd
 * @returns {string|null}
 */
function findSchemaFile(cwd) {
  const candidates = [
    '.env.example',
    '.env.template',
    '.env.schema',
    '.env.sample',
  ]
  for (const name of candidates) {
    const full = resolve(cwd, name)
    if (existsSync(full)) return full
  }
  return null
}

const BUILTIN_ENV_VARS = new Set([
  'PATH',
  'HOME',
  'USER',
  'SHELL',
  'TERM',
  'LANG',
  'EDITOR',
  'VISUAL',
  'TMPDIR',
  'TMP',
  'TEMP',
  'HOSTNAME',
  'LOGNAME',
  'PWD',
  'OLDPWD',
  'SHLVL',
  'DISPLAY',
  'XDG_RUNTIME_DIR',
  'USERPROFILE',
  'APPDATA',
  'LOCALAPPDATA',
  'SYSTEMROOT',
  'WINDIR',
  'COMPUTERNAME',
  'OS',
  'PROCESSOR_ARCHITECTURE',
  'NUMBER_OF_PROCESSORS',
  'COMSPEC',
  'PATHEXT',
  'PROGRAMFILES',
  'SYSTEMDRIVE',
  'USERNAME',
  'USERDOMAIN',
  'NODE_ENV',
  'CI',
])

/** @param {string} key */
function isBuiltinEnvVar(key) {
  return BUILTIN_ENV_VARS.has(key)
}

/**
 * Format guard result as a human-readable report.
 * @param {GuardResult} result
 * @returns {string}
 */
export function formatReport(result) {
  if (result.error) {
    return `env-guard: ${result.error}\n`
  }

  const lines = []

  if (result.ok) {
    lines.push(`env-guard: All ${result.present.length} required variables are set.`)
  } else {
    lines.push(`env-guard: ${result.missing.length} missing environment variable(s):`)
    lines.push('')
    for (const key of result.missing) {
      lines.push(`  - ${key}`)
    }
    lines.push('')
    lines.push(`${result.present.length} of ${result.present.length + result.missing.length} variables present.`)
  }

  return lines.join('\n') + '\n'
}
