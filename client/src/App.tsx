import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import { PortalLayout } from './components/PortalLayout';
import { Spinner } from './components/ui';
import { Account } from './pages/Account';
import { BookingDetail } from './pages/BookingDetail';
import { Bookings } from './pages/Bookings';
import { Communications } from './pages/Communications';
import { Dashboard } from './pages/Dashboard';
import { Invoices } from './pages/Invoices';
import { LinkRequests } from './pages/LinkRequests';
import { ModelDesk } from './pages/ModelDesk';
import { ModelBookingDetail, ModelBookings } from './model/Bookings';
import { ModelCard } from './model/CardScreen';
import { ModelDocuments } from './model/Documents';
import { ModelHome } from './model/Home';
import { ModelLayout } from './model/ModelLayout';
import { ModelSignIn } from './model/ModelSignIn';
import { ModelStatement } from './model/Statement';
import { ModelWallet } from './model/Wallet';
import { Register } from './pages/Register';
import { SignIn } from './pages/SignIn';

function RequireAuth({ children, agencyOnly = false }: { children: ReactNode; agencyOnly?: boolean }) {
  const { user, loading } = useAuth();

  if (loading) return <Spinner label="Checking your session" />;
  if (!user) return <Navigate to="/sign-in" replace />;
  if (user.role === 'model') return <Navigate to="/app" replace />;
  if (agencyOnly && user.role !== 'agency_admin') return <Navigate to="/portal" replace />;

  return <>{children}</>;
}

function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) return <Spinner label="Checking your session" />;
  if (user) return <Navigate to={user.role === 'model' ? '/app' : '/portal'} replace />;

  return <>{children}</>;
}

/** The model app is for models only; anyone else is sent to their own home. */
function RequireModel({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) return <Spinner label="Checking your session" />;
  if (!user) return <Navigate to="/app/sign-in" replace />;
  if (user.role !== 'model') return <Navigate to="/portal" replace />;

  return <>{children}</>;
}

/** Clients land on their dashboard; Genesis staff land on the access queue. */
function PortalHome() {
  const { user } = useAuth();
  return user?.role === 'agency_admin' ? <Navigate to="/agency/link-requests" replace /> : <Dashboard />;
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route
            path="/sign-in"
            element={
              <RedirectIfSignedIn>
                <SignIn />
              </RedirectIfSignedIn>
            }
          />
          <Route
            path="/register"
            element={
              <RedirectIfSignedIn>
                <Register />
              </RedirectIfSignedIn>
            }
          />

          <Route
            path="/app/sign-in"
            element={
              <RedirectIfSignedIn>
                <ModelSignIn />
              </RedirectIfSignedIn>
            }
          />
          <Route
            element={
              <RequireModel>
                <ModelLayout />
              </RequireModel>
            }
          >
            <Route path="/app" element={<ModelHome />} />
            <Route path="/app/bookings" element={<ModelBookings />} />
            <Route path="/app/bookings/:id" element={<ModelBookingDetail />} />
            <Route path="/app/wallet" element={<ModelWallet />} />
            <Route path="/app/card" element={<ModelCard />} />
            <Route path="/app/card/statement" element={<ModelStatement />} />
            <Route path="/app/documents" element={<ModelDocuments />} />
          </Route>

          <Route
            element={
              <RequireAuth>
                <PortalLayout />
              </RequireAuth>
            }
          >
            <Route path="/portal" element={<PortalHome />} />
            <Route path="/portal/bookings" element={<Bookings />} />
            <Route path="/portal/bookings/:id" element={<BookingDetail />} />
            <Route path="/portal/communications" element={<Communications />} />
            <Route path="/portal/invoices" element={<Invoices />} />
            <Route path="/portal/account" element={<Account />} />
            <Route
              path="/agency/models"
              element={
                <RequireAuth agencyOnly>
                  <ModelDesk />
                </RequireAuth>
              }
            />
            <Route
              path="/agency/link-requests"
              element={
                <RequireAuth agencyOnly>
                  <LinkRequests />
                </RequireAuth>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/portal" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
