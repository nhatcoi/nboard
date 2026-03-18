import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';

interface ServiceData {
  name: string;
  status: string;
  user: string;
  file: string;
}

export default function ServiceManager() {
  const [services, setServices] = useState<ServiceData[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);

  const fetchServices = async () => {
    try {
      const data = await invoke<ServiceData[]>('list_services');
      setServices(data);
      setLoading(false);
    } catch (err) {
      console.error('Failed to list services:', err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServices();
  }, []);

  const handleAction = async (name: string, action: 'start' | 'stop' | 'restart') => {
    setActionLoading(`${name}-${action}`);
    try {
      const cmd = `${action}_service`;
      await invoke<string>(cmd, { name });
      showToast(`${action}ed ${name} successfully`, 'success');
      setTimeout(fetchServices, 1000);
    } catch (err) {
      showToast(`Failed to ${action} ${name}: ${err}`, 'error');
    }
    setActionLoading(null);
  };

  const showToast = (msg: string, type: string) => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const getStatusBadge = (status: string) => {
    const s = status.toLowerCase();
    if (s === 'started' || s === 'running') {
      return <span className="badge badge-running"><span className="badge-dot" /> Running</span>;
    } else if (s === 'stopped' || s === 'none') {
      return <span className="badge badge-stopped"><span className="badge-dot" /> Stopped</span>;
    } else if (s === 'error') {
      return <span className="badge badge-warning"><span className="badge-dot" /> Error</span>;
    }
    return <span className="badge badge-info">{status}</span>;
  };

  const isRunning = (status: string) => {
    const s = status.toLowerCase();
    return s === 'started' || s === 'running';
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        Loading services...
      </div>
    );
  }

  if (services.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">🍺</div>
        <div className="empty-state-title">No brew services found</div>
        <div className="empty-state-description">
          Make sure Homebrew is installed and you have services configured via <code>brew services</code>.
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="toolbar">
        <div className="toolbar-spacer" />
        <button className="refresh-btn" onClick={fetchServices}>
          <span className="refresh-icon">🔄</span> Refresh
        </button>
      </div>

      <div className="service-grid">
        {services.map((service, i) => (
          <div className="service-card" key={i}>
            <div className="service-card-header">
              <span className="service-name">{service.name}</span>
              {getStatusBadge(service.status)}
            </div>
            {service.user && (
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 12 }}>
                User: {service.user}
              </div>
            )}
            <div className="service-card-actions">
              {isRunning(service.status) ? (
                <>
                  <button
                    className="btn btn-danger btn-sm"
                    disabled={actionLoading !== null}
                    onClick={() => handleAction(service.name, 'stop')}
                  >
                    {actionLoading === `${service.name}-stop` ? '...' : '⏹ Stop'}
                  </button>
                  <button
                    className="btn btn-warning btn-sm"
                    disabled={actionLoading !== null}
                    onClick={() => handleAction(service.name, 'restart')}
                  >
                    {actionLoading === `${service.name}-restart` ? '...' : '🔄 Restart'}
                  </button>
                </>
              ) : (
                <button
                  className="btn btn-success btn-sm"
                  disabled={actionLoading !== null}
                  onClick={() => handleAction(service.name, 'start')}
                >
                  {actionLoading === `${service.name}-start` ? '...' : '▶ Start'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {toast && (
        <div className={`toast toast-${toast.type}`}>{toast.msg}</div>
      )}
    </div>
  );
}
