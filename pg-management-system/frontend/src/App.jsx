import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import AuthLayout from './layouts/AuthLayout';
import DashboardLayout from './layouts/DashboardLayout';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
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
import BillingPage from './pages/BillingPage';
import StaffList from './pages/staff/StaffList';
import ProtectedRoute from './routes/ProtectedRoute';
import PlanRoute from './routes/PlanRoute';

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
          <Route path="/signup" element={<SignupPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            
            <Route element={<ProtectedRoute allowedRoles={['OWNER', 'MANAGER']} />}>
              <Route path="/pgs" element={<PGList />} />
              <Route path="/pgs/:pgId/rooms" element={<PGRooms />} />
              <Route path="/residents" element={<ResidentList />} />
              <Route path="/attendance" element={<AttendancePage />} />
              <Route path="/billing" element={<BillingPage />} />
              <Route path="/staff" element={<StaffList />} />
            </Route>
            
            <Route element={<ProtectedRoute allowedRoles={['OWNER', 'CHEF', 'MANAGER']} />}>
              <Route path="/chef-dashboard" element={<ChefDashboard />} />
              <Route
                path="/menus"
                element={
                  <PlanRoute minPlan="STANDARD" feature="Menu">
                    <MenuListPage />
                  </PlanRoute>
                }
              />
            </Route>


            <Route element={<ProtectedRoute allowedRoles={['OWNER', 'CHEF']} />}>
              <Route
                path="/inventory"
                element={
                  <PlanRoute minPlan="STANDARD" feature="Inventory">
                    <InventoryList />
                  </PlanRoute>
                }
              />
              <Route
                path="/inventory/dashboard"
                element={
                  <PlanRoute minPlan="STANDARD" feature="Inventory">
                    <InventoryDashboard />
                  </PlanRoute>
                }
              />
              <Route
                path="/inventory/rules"
                element={
                  <PlanRoute minPlan="STANDARD" feature="Consumption rules">
                    <ConsumptionRules />
                  </PlanRoute>
                }
              />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={['OWNER']} />}>
              <Route
                path="/analytics"
                element={
                  <PlanRoute minPlan="PREMIUM" feature="Analytics">
                    <AnalyticsPage />
                  </PlanRoute>
                }
              />
            </Route>
          </Route>
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
