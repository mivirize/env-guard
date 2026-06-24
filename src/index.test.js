import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { parseEnvFile, guard, formatReport } from './index.js'
import { writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const testDir = join(tmpdir(), `env-guard-test-${Date.now()}`)
mkdirSync(testDir, { recursive: true })

describe('parseEnvFile', () => {
  it('parses key=value pairs', () => {
    const result = parseEnvFile('FOO=bar\nBAZ=qux')
    assert.equal(result.get('FOO'), 'bar')
    assert.equal(result.get('BAZ'), 'qux')
  })

  it('ignores comments and blank lines', () => {
    const result = parseEnvFile('# comment\n\nFOO=bar\n  # another\n')
    assert.equal(result.size, 1)
    assert.equal(result.get('FOO'), 'bar')
  })

  it('handles quoted values', () => {
    const result = parseEnvFile('A="hello world"\nB=\'single\'')
    assert.equal(result.get('A'), 'hello world')
    assert.equal(result.get('B'), 'single')
  })

  it('handles export prefix', () => {
    const result = parseEnvFile('export FOO=bar\nexport BAZ=qux')
    assert.equal(result.get('FOO'), 'bar')
    assert.equal(result.get('BAZ'), 'qux')
  })

  it('handles key-only lines (no equals)', () => {
    const result = parseEnvFile('REQUIRED_KEY')
    assert.equal(result.has('REQUIRED_KEY'), true)
    assert.equal(result.get('REQUIRED_KEY'), '')
  })

  it('handles empty values', () => {
    const result = parseEnvFile('EMPTY=')
    assert.equal(result.get('EMPTY'), '')
  })

  it('handles values with equals signs', () => {
    const result = parseEnvFile('URL=postgres://host:5432/db?ssl=true')
    assert.equal(result.get('URL'), 'postgres://host:5432/db?ssl=true')
  })
})

describe('guard', () => {
  it('returns ok when all vars are present', () => {
    const dir = join(testDir, 'all-present')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, '.env.example'), 'FOO=\nBAR=')

    const result = guard({
      cwd: dir,
      env: { FOO: 'a', BAR: 'b' },
    })

    assert.equal(result.ok, true)
    assert.equal(result.missing.length, 0)
    assert.equal(result.present.length, 2)
  })

  it('reports missing vars', () => {
    const dir = join(testDir, 'missing')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, '.env.example'), 'FOO=\nBAR=\nBAZ=')

    const result = guard({
      cwd: dir,
      env: { FOO: 'a' },
    })

    assert.equal(result.ok, false)
    assert.deepEqual(result.missing, ['BAR', 'BAZ'])
    assert.deepEqual(result.present, ['FOO'])
  })

  it('treats empty string as missing', () => {
    const dir = join(testDir, 'empty-val')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, '.env.example'), 'FOO=')

    const result = guard({
      cwd: dir,
      env: { FOO: '' },
    })

    assert.equal(result.ok, false)
    assert.deepEqual(result.missing, ['FOO'])
  })

  it('respects allowDefaults option', () => {
    const dir = join(testDir, 'defaults')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, '.env.example'), 'FOO=default_val\nBAR=')

    const result = guard({
      cwd: dir,
      env: {},
      allowDefaults: true,
    })

    assert.equal(result.ok, false)
    assert.deepEqual(result.missing, ['BAR'])
    assert.deepEqual(result.present, ['FOO'])
  })

  it('finds .env.template when .env.example is absent', () => {
    const dir = join(testDir, 'template')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, '.env.template'), 'X=')

    const result = guard({
      cwd: dir,
      env: { X: 'yes' },
    })

    assert.equal(result.ok, true)
  })

  it('returns error when no schema file found', () => {
    const dir = join(testDir, 'no-schema')
    mkdirSync(dir, { recursive: true })

    const result = guard({
      cwd: dir,
      env: {},
    })

    assert.equal(result.ok, false)
    assert.ok(result.error)
  })

  it('accepts custom schema path', () => {
    const dir = join(testDir, 'custom')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, '.env.production'), 'DB_URL=\nREDIS_URL=')

    const result = guard({
      cwd: dir,
      schemaPath: '.env.production',
      env: { DB_URL: 'postgres://...', REDIS_URL: 'redis://...' },
    })

    assert.equal(result.ok, true)
    assert.equal(result.present.length, 2)
  })
})

describe('formatReport', () => {
  it('formats success message', () => {
    const report = formatReport({ ok: true, missing: [], present: ['A', 'B'], extra: [] })
    assert.match(report, /All 2 required variables are set/)
  })

  it('formats missing vars', () => {
    const report = formatReport({ ok: false, missing: ['X', 'Y'], present: ['A'], extra: [] })
    assert.match(report, /2 missing/)
    assert.match(report, /- X/)
    assert.match(report, /- Y/)
  })

  it('formats error', () => {
    const report = formatReport({ ok: false, missing: [], present: [], extra: [], error: 'not found' })
    assert.match(report, /not found/)
  })
})

// Cleanup
process.on('exit', () => {
  try { rmSync(testDir, { recursive: true, force: true }) } catch {}
})
