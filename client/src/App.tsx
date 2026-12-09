import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PlayerPage } from './pages/PlayerPage';
import { AdminPage } from './pages/AdminPage';
import { StartupSplash } from './components/StartupSplash';

export function App() {
  return (
    <HashRouter>
      <StartupSplash />
      <Routes>
        <Route path="/" element={<PlayerPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}

export default App;
