#!/usr/bin/env node
// Static checks that run without a device or Metro:
//   1. syntax of every .ts/.tsx file
//   2. every import resolves (relative, "@/" alias, or a package listed in package.json)
//   3. every named import from a local module is actually exported there
//   4. every literal route used with the router exists in src/app
//   5. bundled packs follow the lumen-pack rules, assets referenced by app.json exist
//   6. the Bible data adds up to 1189 chapters
//   7. i18n key coverage (needs python3; skipped when missing)
//
// This does NOT replace `npm run typecheck` (tsc) — it complements it and gives
// shorter messages. Usage: node scripts/verify.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const require = createRequire(path.join(ROOT, 'package.json'));

let ts;
try {
  ts = require('typescript');
} catch {
  const alt = process.env.TYPESCRIPT_PATH;
  if (alt) ts = require(alt);
}
if (!ts) {
  console.error('typescript not found. Run `npm install` first (or set TYPESCRIPT_PATH).');
  process.exit(2);
}

const problems = [];
const rel = (p) => path.relative(ROOT, p);
const fail = (area, msg) => problems.push(`[${area}] ${msg}`);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

const files = walk(SRC);
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const deps = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]);

const parsed = new Map();
for (const f of files) {
  const text = fs.readFileSync(f, 'utf8');
  const kind = f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(f, text, ts.ScriptTarget.ESNext, true, kind);
  parsed.set(f, sf);
  // 1. syntax
  const out = ts.transpileModule(text, {
    fileName: f,
    reportDiagnostics: true,
    compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, isolatedModules: true },
  });
  for (const d of out.diagnostics ?? []) {
    const { line } = d.file ? d.file.getLineAndCharacterOfPosition(d.start ?? 0) : { line: 0 };
    fail('syntax', `${rel(f)}:${line + 1} ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`);
  }
}

/* --------------------------------------------------------------- resolution */

const EXTS = ['.ts', '.tsx', '.js', '.json'];
function resolveLocal(fromFile, spec) {
  let base;
  if (spec.startsWith('@/')) base = path.join(SRC, spec.slice(2));
  else base = path.resolve(path.dirname(fromFile), spec);
  const cands = [base, ...EXTS.map((e) => base + e), ...EXTS.map((e) => path.join(base, 'index' + e))];
  return cands.find((c) => fs.existsSync(c) && fs.statSync(c).isFile()) ?? null;
}

const exportCache = new Map();
function exportsOf(file) {
  if (exportCache.has(file)) return exportCache.get(file);
  const set = new Set();
  exportCache.set(file, set); // guards against cycles
  if (file.endsWith('.json')) {
    set.add('*');
    return set;
  }
  const sf = parsed.get(file);
  if (!sf) {
    set.add('*');
    return set;
  }
  for (const n of sf.statements) {
    const mods = ts.canHaveModifiers(n) ? ts.getModifiers(n) ?? [] : [];
    const isExport = mods.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    const isDefault = mods.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);
    if (isExport) {
      if (isDefault) set.add('default');
      else if (ts.isVariableStatement(n)) {
        for (const d of n.declarationList.declarations) collectNames(d.name, set);
      } else if (n.name && ts.isIdentifier(n.name)) set.add(n.name.text);
    }
    if (ts.isExportAssignment(n)) set.add('default');
    if (ts.isExportDeclaration(n)) {
      if (n.exportClause && ts.isNamedExports(n.exportClause)) n.exportClause.elements.forEach((e) => set.add(e.name.text));
      else if (n.exportClause && ts.isNamespaceExport(n.exportClause)) set.add(n.exportClause.name.text);
      else if (n.moduleSpecifier && ts.isStringLiteral(n.moduleSpecifier)) {
        const target = resolveLocal(file, n.moduleSpecifier.text);
        if (target) exportsOf(target).forEach((x) => set.add(x));
      }
    }
  }
  return set;
}
function collectNames(name, set) {
  if (ts.isIdentifier(name)) set.add(name.text);
  else name.elements.forEach((e) => !ts.isOmittedExpression(e) && collectNames(e.name, set));
}

function pkgName(spec) {
  const parts = spec.split('/');
  return spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

const routeLiterals = []; // { file, line, value }

for (const [file, sf] of parsed) {
  const check = (spec, node, names) => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart()).line + 1;
    if (spec.startsWith('.') || spec.startsWith('@/')) {
      const target = resolveLocal(file, spec);
      if (!target) return fail('import', `${rel(file)}:${line} cannot resolve "${spec}"`);
      if (names && names.length) {
        const ex = exportsOf(target);
        if (!ex.has('*')) for (const n of names) if (!ex.has(n)) fail('export', `${rel(file)}:${line} "${n}" is not exported by ${rel(target)}`);
      }
    } else if (!spec.startsWith('node:')) {
      const name = pkgName(spec);
      if (!deps.has(name)) fail('package', `${rel(file)}:${line} "${name}" is not listed in package.json`);
    }
  };
  const visit = (n) => {
    if (ts.isImportDeclaration(n) && ts.isStringLiteral(n.moduleSpecifier)) {
      const names = [];
      const c = n.importClause;
      if (c) {
        if (c.name) names.push('default');
        if (c.namedBindings && ts.isNamedImports(c.namedBindings)) c.namedBindings.elements.forEach((e) => names.push((e.propertyName ?? e.name).text));
      }
      check(n.moduleSpecifier.text, n, names);
    } else if (ts.isExportDeclaration(n) && n.moduleSpecifier && ts.isStringLiteral(n.moduleSpecifier)) {
      const names = n.exportClause && ts.isNamedExports(n.exportClause) ? n.exportClause.elements.map((e) => (e.propertyName ?? e.name).text) : [];
      check(n.moduleSpecifier.text, n, names);
    } else if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'require' && n.arguments[0] && ts.isStringLiteral(n.arguments[0])) {
      const spec = n.arguments[0].text;
      if (spec.startsWith('.')) {
        if (!resolveLocal(file, spec)) fail('import', `${rel(file)}: require("${spec}") not found`);
      }
    }
    // route literals: router.push('/x'), router.replace('/x'), href="/x"
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && ['push', 'replace', 'navigate', 'dismissTo'].includes(n.expression.name.text)) {
      const a = n.arguments[0];
      if (a && (ts.isStringLiteral(a) || ts.isNoSubstitutionTemplateLiteral(a))) routeLiterals.push({ file, line: sf.getLineAndCharacterOfPosition(a.getStart()).line + 1, value: a.text });
    }
    if (ts.isJsxAttribute(n) && n.name.text === 'href' && n.initializer && ts.isStringLiteral(n.initializer)) {
      routeLiterals.push({ file, line: sf.getLineAndCharacterOfPosition(n.getStart()).line + 1, value: n.initializer.text });
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}

/* ------------------------------------------------------------------ routes */

const APP = path.join(SRC, 'app');
const patterns = [];
for (const f of files.filter((x) => x.startsWith(APP + path.sep))) {
  let r = path.relative(APP, f).replace(/\.(tsx|ts)$/, '').split(path.sep);
  if (r[r.length - 1].startsWith('_layout') || r[r.length - 1].startsWith('+')) continue;
  r = r.filter((s) => !/^\(.*\)$/.test(s));
  if (r[r.length - 1] === 'index') r.pop();
  patterns.push(r.map((s) => (/^\[.*\]$/.test(s) ? '*' : s)));
}
const matches = (segs) => patterns.some((p) => p.length === segs.length && p.every((s, i) => s === '*' || s === segs[i]));
const navSrc = fs.readFileSync(path.join(SRC, 'utils', 'nav.ts'), 'utf8');
for (const m of navSrc.matchAll(/`(\/[^`]*)`/g)) routeLiterals.push({ file: path.join(SRC, 'utils', 'nav.ts'), line: 0, value: m[1].replace(/\/\$\{[^}]*\}/g, '/x').replace(/\$\{[^}]*\}/g, '') });
for (const r of routeLiterals) {
  const pathname = r.value.split(/[?#]/)[0];
  if (!pathname.startsWith('/')) continue;
  const segs = pathname.split('/').filter(Boolean);
  if (!matches(segs)) fail('route', `${rel(r.file)}:${r.line} no screen for "${r.value}"`);
}

/* ------------------------------------------------------------------- packs */

const KINDS = ['bible', 'book', 'brochure', 'tract', 'magazine', 'manual', 'workbook', 'weekly', 'other'];
const BLOCKS = ['heading', 'para', 'verse', 'quote', 'list'];
const packDir = path.join(ROOT, 'assets', 'packs');
if (fs.existsSync(packDir)) {
  for (const name of fs.readdirSync(packDir).filter((n) => n.endsWith('.json'))) {
    const where = `assets/packs/${name}`;
    let p;
    try {
      p = JSON.parse(fs.readFileSync(path.join(packDir, name), 'utf8'));
    } catch (e) {
      fail('pack', `${where} is not valid JSON: ${e.message}`);
      continue;
    }
    if (p.format !== 'lumen-pack' || p.version !== 1) fail('pack', `${where} wrong format/version`);
    const pub = p.publication ?? {};
    if (!/^[A-Za-z0-9._-]{1,64}$/.test(pub.id ?? '')) fail('pack', `${where} bad publication.id`);
    if (!pub.title) fail('pack', `${where} missing publication.title`);
    if (!KINDS.includes(pub.kind)) fail('pack', `${where} bad publication.kind`);
    if (!pub.lang) fail('pack', `${where} missing publication.lang`);
    if (!Array.isArray(p.documents) || !p.documents.length) fail('pack', `${where} has no documents`);
    const keys = new Set();
    (p.documents ?? []).forEach((d, i) => {
      if (!d.title) fail('pack', `${where} documents[${i}] has no title`);
      if (d.key) {
        if (keys.has(d.key)) fail('pack', `${where} duplicate key "${d.key}"`);
        keys.add(d.key);
      }
      (d.blocks ?? []).forEach((b, j) => {
        if (!BLOCKS.includes(b.type) || typeof b.text !== 'string') fail('pack', `${where} documents[${i}].blocks[${j}] invalid`);
      });
    });
  }
}
// The bundled loader must reference files that exist.
const packsSrc = fs.readFileSync(path.join(SRC, 'services', 'packs.ts'), 'utf8');
for (const m of packsSrc.matchAll(/require\('([^']+\.json)'\)/g)) {
  if (!fs.existsSync(path.resolve(SRC, 'services', m[1]))) fail('pack', `services/packs.ts requires missing file ${m[1]}`);
}

/* ------------------------------------------------------------ app.json files */

const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
const assetRefs = [];
(function scan(o) {
  if (typeof o === 'string' && /^\.\/assets\//.test(o)) assetRefs.push(o);
  else if (o && typeof o === 'object') Object.values(o).forEach(scan);
})(app);
for (const a of new Set(assetRefs)) if (!fs.existsSync(path.join(ROOT, a))) fail('assets', `app.json references missing ${a}`);

/* ------------------------------------------------------------------- bible */

{
  const text = fs.readFileSync(path.join(SRC, 'data', 'bibleBooks.ts'), 'utf8');
  const n = [...text.matchAll(/^\s*B\(\d+,\s*'[^']+',\s*'[^']*',\s*'[^']*',\s*'[^']*',\s*(\d+)\)/gm)];
  const total = n.reduce((s, m) => s + Number(m[1]), 0);
  if (n.length !== 66) fail('bible', `expected 66 books, found ${n.length}`);
  if (total !== 1189) fail('bible', `expected 1189 chapters, found ${total}`);
}

/* -------------------------------------------------------------------- i18n */

let i18nNote = 'skipped (python3 not found)';
{
  const script = path.join(ROOT, 'scripts', 'i18n-keys.py');
  const r = spawnSync('python3', [script, '--missing'], { cwd: ROOT, encoding: 'utf8' });
  if (!r.error) {
    const out = (r.stdout ?? '') + (r.stderr ?? '');
    if (r.status !== 0 || /missing (pt|en): [1-9]/.test(out)) fail('i18n', out.trim().split('\n').slice(0, 12).join(' | '));
    i18nNote = 'ok';
  }
}

/* ----------------------------------------------------------------- summary */

console.log(`files checked: ${files.length} · routes: ${patterns.length} · route links: ${routeLiterals.length} · i18n: ${i18nNote}`);
if (problems.length) {
  console.error(`\n${problems.length} problem(s):`);
  for (const p of problems) console.error(' - ' + p);
  process.exit(1);
}
console.log('verify: all checks passed');
