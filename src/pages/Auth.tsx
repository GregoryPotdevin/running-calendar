import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { signInWithEmailAndPassword, signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth';
import { auth, firebaseConfigured, googleProvider, useEmulators } from '../firebase';
import { Logo } from '../components/Icon';
import { Spinner } from '../components/bits';
import { createProfile, joinWithInvite } from '../data/api';
import { useApp } from '../data/store';

const INVITE_KEY = 'pendingInvite';

export function rememberInvite(groupId: string, code: string) {
  localStorage.setItem(INVITE_KEY, JSON.stringify({ groupId, code }));
}
function takeInvite(): { groupId: string; code: string } | null {
  try {
    return JSON.parse(localStorage.getItem(INVITE_KEY) || 'null');
  } catch {
    return null;
  }
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="welcome">
      <div className="welcome__brand">
        <Logo size={40} />
        <p>Le programme des courses du club.</p>
      </div>
      <div className="welcome__card">{children}</div>
    </div>
  );
}

export function Login() {
  const [err, setErr] = useState<string | null>(null);
  const login = async () => {
    setErr(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(auth, googleProvider);
      } else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setErr('Connexion impossible. Réessaie.');
      }
    }
  };
  return (
    <Shell>
      {!firebaseConfigured && (
        <p className="error" role="alert">
          Firebase n'est pas configuré : copie <code>.env.example</code> en <code>.env.local</code> (voir README).
        </p>
      )}
      <h1 className="display">Bienvenue</h1>
      <p>Qui court quoi, et quand : tous les week-ends du club au même endroit.</p>
      <button className="btn btn--dark btn--block btn--lg" onClick={login} disabled={!firebaseConfigured}>
        <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
          <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
        </svg>
        Se connecter avec Google
      </button>
      {err && <p className="error" role="alert">{err}</p>}
      {useEmulators && <DevLogin />}
      <p className="muted small">Ton adresse e-mail n'est jamais affichée aux autres membres : seuls ton prénom et ton nom sont visibles.</p>
    </Shell>
  );
}

/** Connexion de test, uniquement avec les émulateurs (comptes créés par npm run seed). */
function DevLogin() {
  const [email, setEmail] = useState('admin@demo.test');
  return (
    <form
      className="card pad form"
      onSubmit={(e) => {
        e.preventDefault();
        signInWithEmailAndPassword(auth, email, 'demo1234').catch((e2) => alert(e2.message));
      }}
    >
      <div className="field">
        <label htmlFor="devmail">Compte de test (émulateur)</label>
        <select id="devmail" value={email} onChange={(e) => setEmail(e.target.value)}>
          <option value="admin@demo.test">Admin démo</option>
          <option value="camille@demo.test">Camille (membre)</option>
          <option value="nouveau@demo.test">Nouveau (en attente)</option>
          <option value="bloque@demo.test">Bloqué (désactivé)</option>
        </select>
      </div>
      <button className="btn btn--outline btn--block">Connexion test</button>
    </form>
  );
}

export function Onboarding() {
  const { user } = useApp();
  const parts = (user?.displayName ?? '').split(' ');
  const [first, setFirst] = useState(parts[0] ?? '');
  const [last, setLast] = useState(parts.slice(1).join(' '));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Shell>
      <h1 className="display">Ton profil</h1>
      <p>Comment veux-tu apparaître dans le club ?</p>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!user) return;
          setBusy(true);
          try {
            await createProfile(user.uid, first, last, user.email);
          } catch (e2) {
            setErr(e2 instanceof Error ? e2.message : String(e2));
            setBusy(false);
          }
        }}
      >
        <div className="field">
          <label htmlFor="first">Prénom</label>
          <input id="first" required maxLength={40} value={first} onChange={(e) => setFirst(e.target.value)} autoComplete="given-name" />
        </div>
        <div className="field">
          <label htmlFor="last">Nom</label>
          <input id="last" required maxLength={40} value={last} onChange={(e) => setLast(e.target.value)} autoComplete="family-name" />
        </div>
        {err && <p className="error">{err}</p>}
        <button className="btn btn--dark btn--block btn--lg" disabled={busy}>
          Continuer
        </button>
      </form>
    </Shell>
  );
}

/** Après la création du profil : consomme un éventuel lien d'invitation, sinon attente de validation. */
export function Pending() {
  const { me } = useApp();
  const [joining, setJoining] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const inv = takeInvite();
    if (!me || !inv || me.status === 'disabled') return;
    setJoining(true);
    joinWithInvite(me, inv.groupId, inv.code)
      .then(() => localStorage.removeItem(INVITE_KEY))
      .catch(() => {
        localStorage.removeItem(INVITE_KEY);
        setErr("Ce lien d'invitation n'est plus valide.");
      })
      .finally(() => setJoining(false));
  }, [me]);

  if (joining) return <Spinner label="On t'ajoute au club…" />;
  if (me?.status === 'disabled')
    return (
      <Shell>
        <h1 className="display">Compte désactivé</h1>
        <p>Ton accès a été désactivé par un administrateur du club.</p>
        <button className="btn btn--outline btn--block" onClick={() => signOut(auth)}>
          Se déconnecter
        </button>
      </Shell>
    );
  return (
    <Shell>
      <h1 className="display">Presque prêt</h1>
      {err && <p className="error">{err}</p>}
      <p>
        Merci {me?.firstName} ! Un responsable du club doit valider ton accès. Tu peux aussi demander un <strong>lien d'invitation</strong> sur le groupe
        WhatsApp du club.
      </p>
      <button className="btn btn--outline btn--block" onClick={() => signOut(auth)}>
        Se déconnecter
      </button>
    </Shell>
  );
}

/** /rejoindre/:groupId/:code */
export function Join() {
  const { groupId, code } = useParams();
  const nav = useNavigate();
  const { me, user, meLoaded } = useApp();
  useEffect(() => {
    if (groupId && code) rememberInvite(groupId, code);
  }, [groupId, code]);
  useEffect(() => {
    if (!user || !meLoaded || !me || !groupId || !code) return;
    if (me.groupIds.includes(groupId)) {
      localStorage.removeItem(INVITE_KEY);
      nav('/', { replace: true });
      return;
    }
    if (me.status === 'disabled') return;
    joinWithInvite(me, groupId, code)
      .then(() => {
        localStorage.removeItem(INVITE_KEY);
        nav('/', { replace: true });
      })
      .catch(() => nav('/', { replace: true }));
  }, [user, me, meLoaded, groupId, code, nav]);
  if (!user) return <Login />;
  if (meLoaded && !me) return <Onboarding />;
  return <Spinner label="On t'ajoute au club…" />;
}
