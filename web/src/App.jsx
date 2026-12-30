import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/layout/Layout.jsx'
import StudioPage from './pages/StudioPage.jsx'
import ProjectsPage from './pages/ProjectsPage.jsx'
import VoicesPage from './pages/VoicesPage.jsx'
import HistoryPage from './pages/HistoryPage.jsx'
import './App.css'

function LegacyRedirect({ to }) {
  const location = useLocation()
  return <Navigate to={{ pathname: to, search: location.search }} replace />
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<StudioPage />} />
        <Route path="/index.html" element={<LegacyRedirect to="/" />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects.html" element={<LegacyRedirect to="/projects" />} />
        <Route path="/voices" element={<VoicesPage />} />
        <Route path="/voices.html" element={<LegacyRedirect to="/voices" />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/history.html" element={<LegacyRedirect to="/history" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
