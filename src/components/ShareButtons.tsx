import { useRaceStats } from '../data/hooks';
import { downloadIcs, shareText, whatsappUrl } from '../lib/share';
import type { Race } from '../lib/types';
import { Icon } from './Icon';

export function ShareButtons({ race }: { race: Race }) {
  const s = useRaceStats()(race.id);
  const extra = s.registered.length ? `👟 ${s.registered.length} du club inscrit${s.registered.length > 1 ? 's' : ''}` : undefined;
  const text = shareText(race, extra);
  const canNativeShare = typeof navigator !== 'undefined' && 'share' in navigator;
  return (
    <div className="sharebar">
      <a className="btn btn--wa" href={whatsappUrl(text)} target="_blank" rel="noopener noreferrer">
        <Icon name="whatsapp" /> Partager sur WhatsApp
      </a>
      <div className="sharebar__row">
        <button type="button" className="btn btn--ghost" onClick={() => downloadIcs(race)}>
          <Icon name="download" size={18} /> Ajouter à mon agenda
        </button>
        {canNativeShare && (
          <button type="button" className="btn btn--ghost" onClick={() => navigator.share({ title: race.name, text }).catch(() => undefined)}>
            <Icon name="share" size={18} /> Autre…
          </button>
        )}
      </div>
    </div>
  );
}
