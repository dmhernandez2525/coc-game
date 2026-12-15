import { renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { createStarterVillage } from '../../engine/village-manager';
import { createSaveManager } from '../../engine/save-manager';
import { useProgressSave } from '../useProgressSave';

it('preserves the menu save, flushes on reload and saves off-village results before navigating', () => {
  const previous = createStarterVillage();
  const saves = createSaveManager();
  saves.save({ ...previous, trophies: 41 }, 'autosave');
  const result = vi.fn();
  const { rerender, unmount } = renderHook(
    ({ state, inVillage }) => useProgressSave(state, inVillage, result),
    { initialProps: { state: previous, inVillage: false } },
  );
  expect(saves.load('autosave')?.trophies).toBe(41);
  rerender({ state: { ...previous, trophies: 43 }, inVillage: true });
  expect(result).not.toHaveBeenCalled();
  window.dispatchEvent(new Event('pagehide'));
  expect(saves.load('autosave')?.trophies).toBe(43);
  rerender({ state: { ...previous, trophies: 47 }, inVillage: false });
  expect(saves.load('autosave')?.trophies).toBe(47);
  expect(result).toHaveBeenCalledWith(true);
  const blocked = vi.spyOn(Object.getPrototypeOf(localStorage), 'setItem').mockImplementation(() => { throw Error('quota'); });
  try {
    rerender({ state: { ...previous, trophies: 52 }, inVillage: false });
    expect(result).toHaveBeenLastCalledWith(false);
  } finally {
    blocked.mockRestore();
    unmount();
  }
  window.dispatchEvent(new Event('pagehide'));
  expect(saves.load('autosave')?.trophies).toBe(47);
});
