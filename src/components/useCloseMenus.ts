import { useEffect } from 'react';

/**
 * Menus déroulants (<details class="menu">) : un clic / tap en dehors,
 * ou la touche Échap, referme ceux qui sont ouverts.
 * Ouvrir un menu referme aussi les autres.
 */
export function useCloseMenus() {
  useEffect(() => {
    const closeAll = (except?: Element | null) => {
      document.querySelectorAll<HTMLDetailsElement>('details.menu[open]').forEach((d) => {
        if (d !== except) d.open = false;
      });
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      closeAll(target?.closest('details.menu'));
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const open = document.querySelector<HTMLDetailsElement>('details.menu[open]');
      if (!open) return;
      open.open = false;
      open.querySelector('summary')?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);
}
