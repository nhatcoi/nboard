import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import './App.css';
import SystemMonitor from './components/SystemMonitor';
import PortManager from './components/PortManager';
import ServiceManager from './components/ServiceManager';
import DockerManager from './components/DockerManager';
import CliRunner from './components/CliRunner';

type Page = 'system' | 'ports' | 'services' | 'docker' | 'cli';

interface QuickStats {
  cpu: number;
  ram: string;
}

const NAV_ITEMS: { id: Page; icon: string; label: string }[] = [
  { id: 'system', icon: '📊', label: 'System Monitor' },
  { id: 'ports', icon: '🔌', label: 'Port Manager' },
  { id: 'services', icon: '⚙️', label: 'Services' },
  { id: 'docker', icon: '🐳', label: 'Docker' },
  { id: 'cli', icon: '⌨️', label: 'CLI Runner' },
];

const PAGE_INFO: Record<Page, { title: string; subtitle: string }> = {
  system: { title: 'System Monitor', subtitle: 'Real-time CPU, RAM, disk & network usage' },
  ports: { title: 'Port Manager', subtitle: 'Scan listening ports and kill processes' },
  services: { title: 'Services', subtitle: 'Manage Homebrew services (start, stop, restart)' },
  docker: { title: 'Docker', subtitle: 'Manage containers, images, and view logs' },
  cli: { title: 'CLI Runner', subtitle: 'Run commands and save favorites' },
};

function App() {
  const [page, setPage] = useState<Page>('system');
  const [quickStats, setQuickStats] = useState<QuickStats>({ cpu: 0, ram: '0' });

  useEffect(() => {
    const fetchQuickStats = async () => {
      try {
        const info = await invoke<any>('get_system_info');
        setQuickStats({
          cpu: Math.round(info.cpu_usage),
          ram: (info.memory_used / 1073741824).toFixed(1),
        });
      } catch (e) {
        // ignore
      }
    };
    fetchQuickStats();
    const interval = setInterval(fetchQuickStats, 5000);
    return () => clearInterval(interval);
  }, []);

  const renderPage = () => {
    switch (page) {
      case 'system': return <SystemMonitor />;
      case 'ports': return <PortManager />;
      case 'services': return <ServiceManager />;
      case 'docker': return <DockerManager />;
      case 'cli': return <CliRunner />;
    }
  };

  const info = PAGE_INFO[page];

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <div className="sidebar-logo-icon">D</div>
            <span className="sidebar-logo-text">DevBox</span>
            <span className="sidebar-logo-version">v0.1</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Modules</div>
          {NAV_ITEMS.map(item => (
            <div
              key={item.id}
              className={`sidebar-item ${page === item.id ? 'active' : ''}`}
              onClick={() => setPage(item.id)}
            >
              <span className="sidebar-item-icon">{item.icon}</span>
              {item.label}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-stats">
            <div className="sidebar-stat">
              <span>CPU</span>
              <span className="sidebar-stat-value">{quickStats.cpu}%</span>
            </div>
            <div className="sidebar-stat">
              <span>RAM</span>
              <span className="sidebar-stat-value">{quickStats.ram} GB</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        <div className="content-header">
          <h1 className="content-title">{info.title}</h1>
          <p className="content-subtitle">{info.subtitle}</p>
        </div>
        <div className="content-body">
          {renderPage()}
        </div>
      </main>
    </div>
  );
}

export default App;
