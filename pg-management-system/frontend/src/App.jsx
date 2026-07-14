import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import AuthLayout from './layouts/AuthLayout';
import DashboardLayout from './layouts/DashboardLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import PGList from './pages/pgs/PGList';
import PGForm from './pages/pgs/PGForm';
import PGRooms from './pages/pgs/PGRooms';
import ResidentList from './pages/residents/ResidentList';
import ResidentForm from './pages/residents/ResidentForm';
import AttendancePage from './pages/AttendancePage';
import InventoryList from './pages/inventory/InventoryList';
import InventoryForm from './pages/inventory/InventoryForm';
import ConsumptionRules from './pages/inventory/ConsumptionRules';
import InventoryDashboard from './pages/inventory/InventoryDashboard';
import ChefDashboard from './pages/ChefDashboard';
import AnalyticsPage from './pages/AnalyticsPage';
import MenuListPage from './pages/MenuListPage';
import CreateMenuPage from './pages/CreateMenuPage';
import EditMenuPage from './pages/EditMenuPage';
import BillingPage from './pages/BillingPage';
import StaffList from './pages/staff/StaffList';
import StaffForm from './pages/staff/StaffForm';
import ProtectedRoute from './routes/ProtectedRoute';

function App() {
  return (
    <Router>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#1e293b',
            color: '#f8fafc',
            borderRadius: '12px',
            padding: '12px 16px',
            fontSize: '14px',
            fontWeight: '500',
            boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
          },
          success: {
            iconTheme: { primary: '#10b981', secondary: '#f8fafc' },
          },
          error: {
            iconTheme: { primary: '#ef4444', secondary: '#f8fafc' },
          },
        }}
      />
      <Routes>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            
            <Route element={<ProtectedRoute allowedRoles={['OWNER', 'MANAGER']} />}>
              <Route path="/pgs" element={<PGList />} />
              <Route path="/pgs/new" element={<PGForm />} />
              <Route path="/pgs/:id/edit" element={<PGForm />} />
              <Route path="/pgs/:pgId/rooms" element={<PGRooms />} />
              <Route path="/residents" element={<ResidentList />} />
              <Route path="/residents/new" element={<ResidentForm />} />
              <Route path="/residents/:id/edit" element={<ResidentForm />} />
              <Route path="/attendance" element={<AttendancePage />} />
              <Route path="/billing" element={<BillingPage />} />
              <Route path="/staff" element={<StaffList />} />
              <Route path="/staff/new" element={<StaffForm />} />
              <Route path="/staff/:id/edit" element={<StaffForm />} />
            </Route>
            
            <Route element={<ProtectedRoute allowedRoles={['OWNER', 'CHEF', 'MANAGER']} />}>
              <Route path="/chef-dashboard" element={<ChefDashboard />} />
              <Route path="/menus" element={<MenuListPage />} />
              <Route path="/menus/new" element={<CreateMenuPage />} />
              <Route path="/menus/:id/edit" element={<EditMenuPage />} />
            </Route>


            <Route element={<ProtectedRoute allowedRoles={['OWNER', 'CHEF']} />}>
              <Route path="/inventory" element={<InventoryList />} />
              <Route path="/inventory/dashboard" element={<InventoryDashboard />} />
              <Route path="/inventory/rules" element={<ConsumptionRules />} />
              <Route path="/inventory/new" element={<InventoryForm />} />
              <Route path="/inventory/:id/edit" element={<InventoryForm />} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={['OWNER']} />}>
              <Route path="/analytics" element={<AnalyticsPage />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
