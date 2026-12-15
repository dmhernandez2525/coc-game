import { useEffect, useLayoutEffect, useRef } from 'react';
import type { VillageState } from '../types/village.ts';
import { createSaveManager } from '../engine/save-manager.ts';

const saves = createSaveManager();

/**
 * The village has a periodic timer. Other screens can change the village
 * (campaign, raid, war, manual load) after that timer has been unmounted.
 * Commit those changes immediately and flush the last village tick on pagehide.
 * Opening a menu without playing must never replace an existing save.
 */
export function useProgressSave(
  state: VillageState,
  inVillage: boolean,
  onResult: (saved: boolean) => void,
) {
  const previous = useRef(state);
  // Commit before the first paint of the result so even an immediate reload is safe.
  useLayoutEffect(() => {
    const changed = previous.current !== state;
    previous.current = state;
    if (changed && !inVillage) onResult(saves.save(state, 'autosave'));
  }, [state, inVillage, onResult]);

  useEffect(() => {
    if (!inVillage) return;
    const flush = () => onResult(saves.save(previous.current, 'autosave'));
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, [inVillage, onResult]);
}
