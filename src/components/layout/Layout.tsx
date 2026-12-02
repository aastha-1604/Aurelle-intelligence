import { ReactNode, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  TrendingUp,
  Package,
  LineChart,
  Sparkles,
  Settings,
  Menu,
  X,
  Store,
  RefreshCw,
} from 'lucide-react';
import { useData } from '../../contexts/DataProvider';
import { cn } from '../../utils/cn';
import { format } from 'date-fns';

const navItems = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/sales', label: 'Sales Analytics', icon: TrendingUp },
  { to: '/inventory', label: 'Inventory', icon: Package },
  { to: '/trends', label: 'Market Trends', icon: LineChart },
  { to: '/intelligence', label: 'AI Intelligence', icon: Sparkles },
  { to: '/settings', label: 'Data & Settings', icon: Settings },
];

export function Layout({ children }: { children: ReactNode }) {
  const { storeConfig, sourceStatus, lastRefresh, isLoading } = useData();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const statusLabel = {
    demo: 'Demo Data',
    uploaded: 'Uploaded Data',
    live: 'Live Connected',
  }[sourceStatus];

  const statusColor = {
    demo: 'bg-taupe-100 text-taupe-700',
    uploaded: 'bg-forest-50 text-forest-700',
    live: 'bg-green-50 text-green-700',
  }[sourceStatus];

  return (
    <div className="min-h-screen flex bg-ivory-50">
      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-taupe-100 transform transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static lg:inset-auto',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex flex-col h-full">
          <div className="px-5 py-6 border-b border-taupe-100">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-forest-500 flex items-center justify-center">
                <span className="text-white font-serif text-lg font-semibold">A</span>
              </div>
              <div>
                <h1 className="font-serif text-lg font-semibold text-charcoal-800 leading-tight">Aurelle</h1>
                <p className="text-[10px] uppercase tracking-widest text-taupe-500">Intelligence</p>
              </div>
            </div>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            {navItems.map(item => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(active ? 'sidebar-link-active' : 'sidebar-link')}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="px-4 py-4 border-t border-taupe-100">
            <div className="flex items-center gap-2 text-xs text-charcoal-500">
              <Store className="w-3.5 h-3.5" />
              <span className="truncate">{storeConfig.storeName}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-charcoal-900/20 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-sm border-b border-taupe-100">
          <div className="flex items-center justify-between px-4 lg:px-8 h-14">
            <div className="flex items-center gap-3">
              <button
                className="lg:hidden p-1.5 rounded-md hover:bg-taupe-50"
                onClick={() => setSidebarOpen(true)}
              >
                <Menu className="w-5 h-5 text-charcoal-600" />
              </button>
              <div className="hidden sm:block">
                <p className="text-sm font-medium text-charcoal-800">{storeConfig.storeName}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className={cn('badge text-[10px]', statusColor)}>{statusLabel}</span>
              {lastRefresh && (
                <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-charcoal-400">
                  <RefreshCw className={cn('w-3 h-3', isLoading && 'animate-spin')} />
                  {format(lastRefresh, 'dd MMM HH:mm')}
                </span>
              )}
              <div className="w-8 h-8 rounded-full bg-taupe-100 flex items-center justify-center text-xs font-medium text-taupe-600">
                {storeConfig.storeName.charAt(0)}
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="px-4 lg:px-8 py-6 max-w-[1400px] mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
