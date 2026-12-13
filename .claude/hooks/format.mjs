// PostToolUse-Hook: formatiert eine von Claude geänderte Datei mit Prettier.
// Tut nichts, solange Prettier im Projekt nicht installiert ist.
// Fehler werden geschluckt, damit der Hook die Arbeit nie blockiert.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const projectDir = process.env.CLAUDE_PROJECT_DIR || process.cwd();

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => (input += chunk));
process.stdin.on('end', () => {
  try {
    const data = JSON.parse(input || '{}');
    const file = data.tool_response?.filePath || data.tool_input?.file_path;
    if (!file) return;

    const absFile = path.resolve(projectDir, file);
    const rel = path.relative(projectDir, absFile);
    if (rel.startsWith('..') || path.isAbsolute(rel)) return; // nur Dateien im Projekt

    let prettierBin;
    try {
      const require = createRequire(path.join(projectDir, 'package.json'));
      const pkgPath = require.resolve('prettier/package.json');
      const pkg = require(pkgPath);
      const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin?.prettier;
      prettierBin = path.join(path.dirname(pkgPath), bin);
    } catch {
      return; // Prettier nicht installiert
    }

    execFileSync(process.execPath, [prettierBin, '--write', '--ignore-unknown', absFile], {
      cwd: projectDir,
      stdio: 'ignore',
      timeout: 20000,
    });
  } catch {
    // bewusst ignoriert
  }
});
