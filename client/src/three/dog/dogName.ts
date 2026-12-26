// The dog's name field (adopting and renaming share it): the cat's name rules (shared itemUse.ts cleanPetName).
import { PET_NAME_MAX } from '@pixel-hotel/shared';

export const NAME_RULE = 'Letters, digits and spaces only.';

export function dogNameField(value: string): HTMLInputElement {
  const f = document.createElement('input');
  f.type = 'text';
  f.className = 'cat-name-field';
  f.maxLength = PET_NAME_MAX;
  f.value = value;
  f.setAttribute('aria-label', 'Dog name');
  f.style.cssText = 'width:100%;box-sizing:border-box;min-height:44px;font:inherit;font-family:var(--font);padding:4px 8px;margin-top:8px';
  f.addEventListener('keydown', (e) => e.key !== 'Enter' && e.key !== 'Escape' && e.stopPropagation());
  return f;
}
