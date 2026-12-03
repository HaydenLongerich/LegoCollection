import { NavLink, Outlet, useLocation } from 'react-router';

const NAV_ITEMS = [
  { path: '/', label: 'Overview' },
  { path: '/sets', label: 'All Sets' },
  { path: '/collection', label: 'My Collection' },
  { path: '/accessories', label: 'Boxes & Instructions' },
  { path: '/sales', label: 'Sales' },
  { path: '/exports', label: 'Exports' },
] as const;

const today = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

export function Layout() {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand__dot" aria-hidden="true" />
          <div>
            <div className="brand__name">brickledger.</div>
            <div className="brand__tagline">Your collection, considered.</div>
          </div>
        </div>
        <div className="eyebrow sidebar__label">Ledger / {new Date().getFullYear()}</div>
        <nav className="nav" aria-label="Main">
          {NAV_ITEMS.map((item, index) => (
            <NavLink key={item.path} to={item.path} end={item.path === '/'} className="nav__link">
              <span aria-hidden="true">{String(index).padStart(2, '0')}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar__footer">
          <strong>LOCAL-FIRST / PRIVATE</strong>
          No account. No cloud. Just your sets.
        </div>
      </aside>
      <main className="workspace">
        <div className="topbar">
          <Breadcrumb />
          <span className="eyebrow">{today.format(new Date())}</span>
        </div>
        <Outlet />
      </main>
    </div>
  );
}

function Breadcrumb() {
  const { pathname } = useLocation();
  const index = Math.max(
    NAV_ITEMS.findIndex((item) => item.path === pathname),
    0,
  );
  const item = NAV_ITEMS[index] ?? NAV_ITEMS[0];
  return <span className="eyebrow">{`${String(index).padStart(2, '0')} / ${item.label}`}</span>;
}
