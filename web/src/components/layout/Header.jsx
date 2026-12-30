import { NavLink } from 'react-router-dom'
import { AudioLines, Folder, History, PanelsTopLeft, UsersRound } from 'lucide-react'

const NAV_ITEMS = [
  { to: '/', Icon: PanelsTopLeft, label: 'Studio', end: true },
  { to: '/projects', Icon: Folder, label: 'Projects' },
  { to: '/voices', Icon: UsersRound, label: 'Voices' },
  { to: '/history', Icon: History, label: 'History' },
]

export default function Header() {
  return (
    <header>
      <div className="wrap">
        <strong>
          <b className="logo">
            <AudioLines aria-hidden="true" />
          </b>
          Voice Studio
        </strong>
        <nav aria-label="Main">
          {NAV_ITEMS.map(({ to, Icon, label, end }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="profile">
          <small>Local studio</small>
          <b>AS</b>
        </div>
      </div>
    </header>
  )
}
