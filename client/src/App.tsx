import { Navigate, Route, Routes } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import WatchPartyRoom from './pages/WatchPartyRoom';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/room/:roomId" element={<WatchPartyRoom />} />
      <Route path="/join/:roomId" element={<LandingPage autoOpenJoin />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
