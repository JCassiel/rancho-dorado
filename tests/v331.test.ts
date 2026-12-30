import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';

describe('Puerto Brisa 100% costero y pestaña costa en álbum v3.31.0', () => {
  it('mantiene la versión 3.31.0', () => {
    expect(APP_VERSION).toBe('3.31.0');
  });

  it('oculta pinos, arbustos, cercas y pacas en costa y construye mar/muelles/palmeras/veleros', () => {
    const env = readFileSync(new URL('../src/client/scene3d/environment.ts', import.meta.url), 'utf8');
    expect(env).toContain('this.pineTrunks.visible = false;');
    expect(env).toContain('this.leafTrunks.visible = false;');
    expect(env).toContain('this.bushes.visible = false;');
    expect(env).toContain('this.staticProps.visible = false;');
    expect(env).toContain('#18a2ba');
    expect(env).toContain('#eed6a3');
    expect(env).toContain('buildCoastalExterior()');
  });

  it('omite ranchYard y molino en el centro de Puerto Brisa y agrega gaviotas blancas', () => {
    const villagers = readFileSync(new URL('../src/client/scene3d/villagers.ts', import.meta.url), 'utf8');
    expect(villagers).toContain('if (costa) continue;');
    expect(villagers).toContain('white seagulls in Puerto Brisa');
  });

  it('muestra pestaña explícita costa (Puerto Brisa) en el álbum de propiedades', () => {
    const modals = readFileSync(new URL('../src/client/ui/modals.ts', import.meta.url), 'utf8');
    expect(modals).toContain('data-album-map="costa"');
    expect(modals).toContain('album-map-tabs');
  });
});
