/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ToastProvider } from './context/ToastContext';
import AdminPage from './pages/AdminPage';
import AuthPage from './pages/AuthPage';
import CouplePage from './pages/CouplePage';
import CreationsPage from './pages/CreationsPage';
import DashboardPage from './pages/DashboardPage';
import DatesPage from './pages/DatesPage';
import GamesPage from './pages/GamesPage';
import GeneratorPage from './pages/GeneratorPage';
import GuestManagePage from './pages/GuestManagePage';
import InvitePage from './pages/InvitePage';
import LandingPage from './pages/LandingPage';
import MemoriesPage from './pages/MemoriesPage';
import NotificationsPage from './pages/NotificationsPage';
import PricingPage from './pages/PricingPage';
import PublicCardPage from './pages/PublicCardPage';
import StudioCreatePage from './pages/StudioCreatePage';

export default function App() {
  return (
    <LanguageProvider>
      <ToastProvider>
        <AuthProvider>
          <HashRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/admin" element={<AdminPage />} />

              {/* Public & Guest Management Routes */}
              <Route path="/card/:token" element={<PublicCardPage />} />
              <Route path="/s/:token" element={<PublicCardPage />} />
              <Route path="/manage/:manageToken" element={<GuestManagePage />} />
              <Route path="/invite/:code" element={<InvitePage />} />
              <Route path="/game/:code" element={<GamesPage />} />

              {/* Surprise Studio */}
              <Route path="/create/card" element={<StudioCreatePage defaultType="card" />} />
              <Route
                path="/create/future-letter"
                element={<StudioCreatePage defaultType="future_letter" />}
              />
              <Route
                path="/create/reasons"
                element={<StudioCreatePage defaultType="reasons_book" />}
              />
              <Route
                path="/create/secret-box"
                element={<StudioCreatePage defaultType="secret_box" />}
              />
              <Route path="/create/gift" element={<StudioCreatePage defaultType="virtual_gift" />} />
              <Route path="/create/builder" element={<StudioCreatePage defaultType="custom_page" />} />

              {/* App Workspace */}
              <Route path="/app" element={<DashboardPage />} />
              <Route path="/app/creations" element={<CreationsPage />} />
              <Route path="/app/memories" element={<MemoriesPage />} />
              <Route path="/app/dates" element={<DatesPage />} />
              <Route path="/app/games" element={<GamesPage />} />
              <Route path="/app/generator" element={<GeneratorPage />} />
              <Route path="/app/couple" element={<CouplePage />} />
              <Route path="/app/notifications" element={<NotificationsPage />} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </HashRouter>
        </AuthProvider>
      </ToastProvider>
    </LanguageProvider>
  );
}
