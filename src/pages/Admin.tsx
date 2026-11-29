import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { Avatar } from '../components/bits';
import { Icon } from '../components/Icon';
import {
  adminApprove,
  adminCreateGroup,
  adminCreateInvite,
  adminDeleteInvite,
  adminDeleteMember,
  adminRemoveFromGroup,
  adminSetRole,
  adminSetStatus
} from '../data/api';
import { fullName, useApp } from '../data/store';
import { whatsappUrl } from '../lib/share';
import type { GroupType, Member } from '../lib/types';

function inviteUrl(groupId: string, code: string) {
  return `${window.location.origin}/rejoindre/${groupId}/${code}`;
}

function Invites({ groupId, groupName }: { groupId: string; groupName: string }) {
  const [codes, setCodes] = useState<string[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => onSnapshot(collection(db, 'groups', groupId, 'invites'), (s) => setCodes(s.docs.map((d) => d.id))), [groupId]);
  return (
    <section className="card pad">
      <h2 className="cardtitle">Liens d'invitation · {groupName}</h2>
      <p className="muted small">Toute personne qui ouvre ce lien et se connecte avec Google rejoint directement le groupe. Supprime le lien pour le désactiver.</p>
      <ul className="invites">
        {codes.map((c) => (
          <li key={c}>
            <code>{inviteUrl(groupId, c).replace(/^https?:\/\//, '')}</code>
            <div className="invites__actions">
              <button
                className="btn btn--soft"
                onClick={async () => {
                  await navigator.clipboard.writeText(inviteUrl(groupId, c));
                  setCopied(c);
                }}
              >
                {copied === c ? 'Copié ✓' : 'Copier'}
              </button>
              <a className="btn btn--wa" target="_blank" rel="noopener noreferrer" href={whatsappUrl(`Rejoins ${groupName} sur Allure, le programme des courses du club :\n${inviteUrl(groupId, c)}`)}>
                <Icon name="whatsapp" size={18} /> WhatsApp
              </a>
              <button className="iconbtn" aria-label="Supprimer ce lien" onClick={() => confirm('Désactiver ce lien ?') && adminDeleteInvite(groupId, c)}>
                <Icon name="trash" size={18} />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <button className="btn btn--dark" onClick={() => adminCreateInvite(groupId)}>
        + Nouveau lien
      </button>
    </section>
  );
}

function MemberRow({ m, groupId }: { m: Member; groupId: string }) {
  const { user } = useApp();
  const self = m.id === user?.uid;
  return (
    <li className="adminrow">
      <Avatar member={m} size={36} />
      <div className="adminrow__text">
        <strong>{fullName(m)}</strong>
        <span className="small muted">
          {m.role === 'admin' ? 'Admin · ' : ''}
          {m.status === 'active' ? 'Actif' : m.status === 'disabled' ? 'Désactivé' : 'En attente'}
        </span>
      </div>
      {!self && (
        <div className="adminrow__actions">
          {m.status === 'pending' && (
            <button className="btn btn--dark" onClick={() => adminApprove(m.id, groupId)}>
              Accepter
            </button>
          )}
          {m.status === 'active' && (
            <button className="btn btn--soft" onClick={() => confirm(`Désactiver ${fullName(m)} ? Il/elle ne verra plus rien.`) && adminSetStatus(m.id, 'disabled')}>
              Désactiver
            </button>
          )}
          {m.status === 'disabled' && (
            <button className="btn btn--soft" onClick={() => adminSetStatus(m.id, 'active')}>
              Réactiver
            </button>
          )}
          <details className="menu">
            <summary aria-label={`Plus d'actions pour ${fullName(m)}`}>···</summary>
            <div
              className="menu__list"
              onClick={(e) => {
                if ((e.target as Element).closest('button')) (e.currentTarget.closest('details') as HTMLDetailsElement).open = false;
              }}
            >
              {m.groupIds.includes(groupId) && <button onClick={() => adminRemoveFromGroup(m.id, groupId)}>Retirer du groupe</button>}
              {m.role === 'admin' ? (
                <button onClick={() => adminSetRole(m.id, 'member')}>Retirer les droits admin</button>
              ) : (
                <button onClick={() => confirm(`Donner les droits admin à ${fullName(m)} ?`) && adminSetRole(m.id, 'admin')}>Nommer admin</button>
              )}
              <button
                className="danger"
                onClick={() =>
                  confirm(`Supprimer définitivement ${fullName(m)} ? Son profil, ses inscriptions et ses chronos seront effacés.`) && adminDeleteMember(m.id)
                }
              >
                Supprimer le membre
              </button>
            </div>
          </details>
        </div>
      )}
    </li>
  );
}

export default function Admin() {
  const { isAdmin, allMembers, groupId, group, groups } = useApp();
  const [gid, setGid] = useState('');
  const [gname, setGname] = useState('');
  const [gtype, setGtype] = useState<GroupType>('club');
  if (!isAdmin) return <Navigate to="/" replace />;

  const pending = allMembers.filter((m) => m.status === 'pending');
  const inGroup = allMembers.filter((m) => m.status !== 'pending' && m.groupIds.includes(groupId)).sort((a, b) => a.firstName.localeCompare(b.firstName, 'fr'));
  const disabled = allMembers.filter((m) => m.status === 'disabled' && !m.groupIds.includes(groupId));

  return (
    <div className="admin">
      <div className="subhead">
        <h1 className="display">Administration</h1>
      </div>
      <p className="muted small">
        La modération des contenus se fait directement sur les fiches : en tant qu'admin tu peux supprimer n'importe quelle course, message ou chrono (icône corbeille).
      </p>

      <section className="card pad">
        <h2 className="cardtitle">En attente · {pending.length}</h2>
        {pending.length === 0 ? (
          <p className="muted small">Personne en attente. Les nouveaux comptes arrivent ici, sauf s'ils passent par un lien d'invitation.</p>
        ) : (
          <ul className="adminlist">
            {pending.map((m) => (
              <MemberRow key={m.id} m={m} groupId={groupId} />
            ))}
          </ul>
        )}
      </section>

      {group && <Invites groupId={group.id} groupName={group.name} />}

      <section className="card pad">
        <h2 className="cardtitle">Membres · {group?.name}</h2>
        <ul className="adminlist">
          {inGroup.map((m) => (
            <MemberRow key={m.id} m={m} groupId={groupId} />
          ))}
        </ul>
        {disabled.length > 0 && (
          <>
            <h3 className="small strong">Désactivés hors groupe</h3>
            <ul className="adminlist">
              {disabled.map((m) => (
                <MemberRow key={m.id} m={m} groupId={groupId} />
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="card pad">
        <h2 className="cardtitle">Groupes</h2>
        <ul className="plainlist">
          {groups.map((g) => (
            <li key={g.id}>
              <span className="tag">{g.type === 'club' ? 'CLUB' : 'GROUPE'}</span> {g.name} <code className="muted small">{g.id}</code>
            </li>
          ))}
        </ul>
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault();
            await adminCreateGroup(gid, gname, gtype);
            setGid('');
            setGname('');
          }}
        >
          <div className="field">
            <label htmlFor="gname">Nom du groupe</label>
            <input
              id="gname"
              required
              value={gname}
              onChange={(e) => {
                setGname(e.target.value);
                setGid(
                  e.target.value
                    .normalize('NFD')
                    .replace(/[̀-ͯ]/g, '')
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, '')
                );
              }}
            />
          </div>
          <div className="row2">
            <div className="field">
              <label htmlFor="gid">Identifiant</label>
              <input id="gid" required pattern="[a-z0-9-]{2,40}" value={gid} onChange={(e) => setGid(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="gtype">Type</label>
              <select id="gtype" value={gtype} onChange={(e) => setGtype(e.target.value as GroupType)}>
                <option value="club">Club</option>
                <option value="other">Autre groupe</option>
              </select>
            </div>
          </div>
          <button className="btn btn--dark">Créer le groupe</button>
        </form>
      </section>
    </div>
  );
}
