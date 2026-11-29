import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPTS_ROOT = path.join(ROOT, 'assets/scripts');

export function loadTsModule(relPath, cache = new Map()) {
  const full = path.resolve(SCRIPTS_ROOT, relPath);
  if (cache.has(full)) return cache.get(full).exports;
  const compiled = ts.transpileModule(fs.readFileSync(full, 'utf8'), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2020,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
      experimentalDecorators: true,
    },
    fileName: full,
  }).outputText;
  const module = { exports: {} };
  cache.set(full, module);
  const req = spec => loadTsModule(path.relative(SCRIPTS_ROOT, path.resolve(path.dirname(full), `${spec}.ts`)), cache);
  const fn = vm.runInThisContext(`(function(exports,require,module){${compiled}\n})`, { filename: relPath });
  fn(module.exports, req, module);
  return module.exports;
}

export { ROOT, SCRIPTS_ROOT, fs, path, test, assert };
