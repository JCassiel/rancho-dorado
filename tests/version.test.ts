import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';

describe('Versión del producto', () => {
  it('mantiene la versión 3.13.0 en el Worker, paquete y HTML', () => {
    const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      version: string;
    };
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const workerSource = readFileSync(new URL('../src/worker/index.ts', import.meta.url), 'utf8');
    expect(APP_VERSION).toBe('3.13.0');
    expect(packageJson.version).toBe(APP_VERSION);
    expect(html).toContain(`<meta name="app-version" content="${APP_VERSION}" />`);
    expect(html).toContain('<title>Monopolio Bravío — Compra negocios. Haz tratos. Domina el valle.</title>');
    expect(workerSource).toContain("return Response.json({ ok: true, service: 'rancho-dorado', version: APP_VERSION });");
  });
});
