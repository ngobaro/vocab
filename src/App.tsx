import { Route, Routes } from 'react-router-dom';
import { Layout, RequireAuth } from './components/Layout';
import Dashboard from './pages/Dashboard';
import DeckPage from './pages/DeckPage';
import LoginPage from './pages/LoginPage';
import StatsPage from './pages/StatsPage';
import StudyPage from './pages/StudyPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="decks/:id" element={<DeckPage />} />
          <Route path="study/:deckId" element={<StudyPage />} />
          <Route path="stats" element={<StatsPage />} />
          <Route path="*" element={<div className="card center">Không tìm thấy trang.</div>} />
        </Route>
      </Route>
    </Routes>
  );
}
