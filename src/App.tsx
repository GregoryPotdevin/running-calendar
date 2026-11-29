import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Spinner } from './components/bits';
import { AppProvider, useApp } from './data/store';
import { Join, Login, Onboarding, Pending } from './pages/Auth';
import Programme from './pages/Programme';

const Month = lazy(() => import('./pages/Month'));
const RaceDetail = lazy(() => import('./pages/RaceDetail'));
const RaceForm = lazy(() => import('./pages/RaceForm'));
const Members = lazy(() => import('./pages/Members'));
const Profile = lazy(() => import('./pages/Profile'));
const Explore = lazy(() => import('./pages/Explore'));
const Admin = lazy(() => import('./pages/Admin'));

function Gate() {
  const { ready, user, me, meLoaded, isActive, error } = useApp();
  if (!ready) return <Spinner />;
  if (!user) return <Login />;
  if (!meLoaded) return <Spinner />;
  if (!me) return <Onboarding />;
  if (!isActive) return <Pending />;
  return (
    <Suspense fallback={<Spinner />}>
      {error && <p className="error banner" role="alert">{error}</p>}
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Programme />} />
          <Route path="mois" element={<Month />} />
          <Route path="explorer" element={<Explore />} />
          <Route path="membres" element={<Members />} />
          <Route path="membre/:id" element={<Profile />} />
          <Route path="ajouter" element={<RaceForm />} />
          <Route path="course/:id" element={<RaceDetail />} />
          <Route path="course/:id/modifier" element={<RaceForm />} />
          <Route path="admin" element={<Admin />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/rejoindre/:groupId/:code" element={<Join />} />
          <Route path="*" element={<Gate />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
