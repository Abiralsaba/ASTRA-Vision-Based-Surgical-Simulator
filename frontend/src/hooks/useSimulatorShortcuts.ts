import { useEffect } from 'react';
import type { SurgicalInstrumentType } from '@astra/vision-engine';

const TOOL_HOTKEYS: Record<string, SurgicalInstrumentType> = {
  '1': 'forceps',
  '2': 'scalpel',
  '3': 'scissors',
  '4': 'needle_holder',
  '5': 'probe',
};

interface ShortcutCallbacks {
  onTogglePause: () => void;
  onRestart: () => void;
  onToggleFullscreen: () => void;
  onToggleMute: () => void;
  onToggleGuide: () => void;
  onSelectInstrument: (inst: SurgicalInstrumentType) => void;
}

/**
 * Accessible keyboard shortcut controller for the Virtual Operating Room.
 */
export function useSimulatorShortcuts(callbacks: ShortcutCallbacks) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'p' || e.key === 'Escape') {
        callbacks.onTogglePause();
      } else if (key === 'r' && !e.metaKey && !e.ctrlKey) {
        callbacks.onRestart();
      } else if (key === 'f' && !e.metaKey && !e.ctrlKey) {
        callbacks.onToggleFullscreen();
      } else if (key === 'm') {
        callbacks.onToggleMute();
      } else if (key === 'g') {
        callbacks.onToggleGuide();
      } else if (TOOL_HOTKEYS[e.key]) {
        callbacks.onSelectInstrument(TOOL_HOTKEYS[e.key]);
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [callbacks]);
}
