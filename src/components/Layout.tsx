import { NavLink, Outlet, Link } from 'react-router-dom';
import { useApp, initials } from '../data/store';
import { Icon, Logo } from './Icon';
import { ChronoPrompt } from './ChronoPrompt';
import { ScrollManager } from './ScrollManager';
import { useCloseMenus } from './useCloseMenus';

function GroupSwitcher() {
  const { groups, groupId, setGroupId, group } = useApp();
  if (groups.length <= 1) {
    return group ? (
      <span className="groupchip">
        <span className="groupchip__type">{group.type === 'club' ? 'CLUB' : 'GROUPE'}</span>
        <span className="groupchip__name">{group.name}</span>
      </span>
    ) : null;
  }
  return (
    <label className="groupchip groupchip--select">
      <span className="sr-only">Groupe affiché</span>
      <span className="groupchip__type">{group?.type === 'club' ? 'CLUB' : 'GROUPE'}</span>
      <select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
        {groups.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </select>
      <Icon name="chevron" size={14} />
    </label>
  );
}

const tabs = [
  { to: '/', label: 'Programme', icon: 'list' as const, end: true },
  { to: '/mois', label: 'Mois', icon: 'calendar' as const },
  { to: '/explorer', label: 'Explorer', icon: 'search' as const },
  { to: '/membres', label: 'Membres', icon: 'users' as const }
];

export function Layout() {
  const { me, isAdmin } = useApp();
  useCloseMenus();
  return (
    <div className="app">
      <ScrollManager />
      <header className="topbar">
        <div className="topbar__inner">
          <Link to="/" className="topbar__logo" aria-label="Programme">
            <Logo />
          </Link>
          <GroupSwitcher />
          <span className="spacer" />
          {isAdmin && (
            <NavLink to="/admin" className="topbar__admin" aria-label="Administration">
              <Icon name="shield" size={20} />
            </NavLink>
          )}
          {me && (
            <NavLink to={`/membre/${me.id}`} className="topbar__me" aria-label="Mon profil">
              <span>{initials(me)}</span>
            </NavLink>
          )}
        </div>
      </header>

      <main className="page">
        <Outlet />
      </main>

      <nav className="tabbar" aria-label="Navigation principale">
        {tabs.slice(0, 2).map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className="tabbar__item">
            <Icon name={t.icon} size={22} />
            {t.label}
          </NavLink>
        ))}
        <NavLink to="/ajouter" className="tabbar__add" aria-label="Ajouter une course">
          <span>
            <Icon name="plus" size={24} />
          </span>
        </NavLink>
        {tabs.slice(2).map((t) => (
          <NavLink key={t.to} to={t.to} className="tabbar__item">
            <Icon name={t.icon} size={22} />
            {t.label}
          </NavLink>
        ))}
      </nav>
      <ChronoPrompt />
    </div>
  );
}
