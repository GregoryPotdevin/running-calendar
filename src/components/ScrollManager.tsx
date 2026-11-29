import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

const positions = new Map<string, number>();
/** Dernière position de défilement connue (mise à jour par l'utilisateur, pas par le rendu). */
let lastY = 0;

/**
 * Nouvel écran → on repart en haut de page.
 * Retour arrière (bouton retour / geste) → on retrouve la position de lecture.
 */
export function ScrollManager() {
  const location = useLocation();
  const navType = useNavigationType();
  const prevKey = useRef<string | null>(null);

  useEffect(() => {
    // le navigateur ne doit pas tenter sa propre restauration (elle tombe à côté avec une SPA)
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const onScroll = () => (lastY = window.scrollY);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useLayoutEffect(() => {
    // window.scrollY peut déjà être faussé (page suivante plus courte) : on garde la dernière valeur vue
    if (prevKey.current) positions.set(prevKey.current, lastY);
    prevKey.current = location.key;

    const target = navType === 'POP' ? (positions.get(location.key) ?? 0) : 0;
    window.scrollTo(0, target);
    lastY = target;
    if (target === 0) return;

    // le contenu peut arriver un peu après (chargement différé) : on réessaie brièvement
    let tries = 0;
    let raf = 0;
    const retry = () => {
      if (Math.abs(window.scrollY - target) < 2 || tries++ > 30) return;
      window.scrollTo(0, target);
      raf = requestAnimationFrame(retry);
    };
    raf = requestAnimationFrame(retry);
    return () => cancelAnimationFrame(raf);
  }, [location.key, navType]);

  return null;
}
