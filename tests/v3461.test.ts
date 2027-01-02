import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';

const read = (rel: string) => readFileSync(resolve(process.cwd(), rel), 'utf8');

describe('v3.46.1 · Props en mano, auditoría 34 avatares y toast Paso 2', () => {
  it('expone APP_VERSION 3.46.1', () => {
    expect(APP_VERSION).toBe('3.46.1');
  });

  it('agrega hasParts a Diorama para evitar bake vacío', () => {
    const src = read('src/client/scene3d/propertyMeshes.ts');
    expect(src).toContain('get hasParts(): boolean');
    expect(src).toContain('return this.parts.length > 0;');
  });

  it('ancla los props sostenidos a leftArm y rightArm en characters.ts', () => {
    const src = read('src/client/scene3d/characters.ts');
    expect(src).toContain('leftHand = new Diorama()');
    expect(src).toContain('rightHand = new Diorama()');
    expect(src).toContain('if (leftHand.hasParts) this.leftArm.add(leftHand.bake());');
    expect(src).toContain('if (rightHand.hasParts) this.rightArm.add(rightHand.bake());');
  });

  it('protege la fila de retratos del Paso 2 contra el toast de racha diaria', () => {
    const mainSrc = read('src/client/main.ts');
    const cssSrc = read('src/client/style.css');
    expect(mainSrc).toContain("document.querySelector('.mf-step-character')");
    expect(cssSrc).toContain('body:has(.mf-step-character) #toast-layer');
  });
});
