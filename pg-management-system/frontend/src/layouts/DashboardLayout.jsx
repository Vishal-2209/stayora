import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import PlanUpgradeDialog from '../components/PlanUpgradeDialog';

const DashboardLayout = () => {
  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <Navbar />
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          <div className="animate-fade-up">
            <Outlet />
          </div>
        </main>
      </div>
      {/* Mounted once at the layout level: a plan can be refused from any
          screen, so the prompt belongs to the shell rather than to any page. */}
      <PlanUpgradeDialog />
    </div>
  );
};

export default DashboardLayout;
