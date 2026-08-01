import { Outlet } from 'react-router-dom';

const AuthLayout = () => {
  return (
    <div className="min-h-screen flex">
      {/* Left panel - branding */}
      <div className="hidden lg:flex lg:w-[45%] bg-gray-900 flex-col justify-between p-10">
        <div>
          <div className="flex items-center gap-2.5 mb-16">
            <img src="/logo.png" alt="PGPulse" className="h-8 w-8 object-contain brightness-0 invert" />
            <span className="text-white text-lg font-bold">PGPulse</span>
          </div>
          <h1 className="text-white text-3xl font-bold leading-tight max-w-sm">
            Manage your PG properties with clarity and control.
          </h1>
        </div>
        <div className="space-y-4">
          {[
            'Multi-property management from one dashboard',
            'AI-powered face recognition attendance',
            'Real-time analytics and meal predictions',
          ].map((text, i) => (
            <div key={i} className="flex items-center gap-3 text-gray-400 text-sm">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              {text}
            </div>
          ))}
        </div>
      </div>

      {/* Right panel - form */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 bg-white">
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="lg:hidden mb-8">
            <div className="flex items-center gap-2.5 mb-6">
              <img src="/logo.png" alt="PGPulse" className="h-8 w-8 object-contain" />
              <span className="text-gray-900 text-lg font-bold">PGPulse</span>
            </div>
          </div>
          <Outlet />
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
