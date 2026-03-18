import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';

interface PortData {
  port: number;
  pid: string;
  process_name: string;
  user: string;
  protocol: string;
}

export default function PortManager() {
  const [ports, setPorts] = useState<PortData[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [confirmKill, setConfirmKill] = useState<PortData | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);

  const fetchPorts = async () => {
    try {
      const data = await invoke<PortData[]>('scan_ports');
      setPorts(data);
      setLoading(false);
    } catch (err) {
      console.error('Failed to scan ports:', err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPorts();
    const interval = setInterval(fetchPorts, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleKill = async (port: PortData) => {
    try {
      await invoke<string>('kill_port', { pid: port.pid });
      showToast(`Killed process ${port.process_name} (PID: ${port.pid}) on port ${port.port}`, 'success');
      setConfirmKill(null);
      fetchPorts();
    } catch (err) {
      showToast(`Failed to kill: ${err}`, 'error');
      setConfirmKill(null);
    }
  };

  const showToast = (msg: string, type: string) => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const filtered = ports.filter(p =>
    filter === '' ||
    p.port.toString().includes(filter) ||
    p.process_name.toLowerCase().includes(filter.toLowerCase())
  );

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        Scanning ports...
      </div>
    );
  }

  return (
    <div>
      <div className="toolbar">
        <input
          className="input search-input"
          placeholder="Search port or process..."
          value={filter}
          onChange={e => setFilter(e.target.value)}
        />
        <div className="toolbar-spacer" />
        <button className="refresh-btn" onClick={fetchPorts}>
          <span className="refresh-icon">🔄</span> Refresh
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🔌</div>
          <div className="empty-state-title">No listening ports found</div>
          <div className="empty-state-description">
            {filter ? 'Try a different search term' : 'No processes are currently listening on any ports'}
          </div>
        </div>
      ) : (
        <div className="card">
          <table className="data-table">
            <thead>
              <tr>
                <th>Port</th>
                <th>Process</th>
                <th>PID</th>
                <th>User</th>
                <th>Protocol</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p, i) => (
                <tr key={i}>
                  <td>
                    <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
                      :{p.port}
                    </span>
                  </td>
                  <td>{p.process_name}</td>
                  <td style={{ color: 'var(--text-muted)' }}>{p.pid}</td>
                  <td style={{ color: 'var(--text-muted)' }}>{p.user}</td>
                  <td>
                    <span className="badge badge-info">{p.protocol}</span>
                  </td>
                  <td>
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => setConfirmKill(p)}
                    >
                      Kill
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ marginTop: 12, fontSize: 12, color: 'var(--text-muted)' }}>
        {filtered.length} port{filtered.length !== 1 ? 's' : ''} listening
      </div>

      {confirmKill && (
        <div className="confirm-overlay" onClick={() => setConfirmKill(null)}>
          <div className="confirm-dialog" onClick={e => e.stopPropagation()}>
            <div className="confirm-title">⚠️ Kill Process</div>
            <div className="confirm-message">
              Are you sure you want to kill <strong>{confirmKill.process_name}</strong> (PID: {confirmKill.pid}) on port <strong>:{confirmKill.port}</strong>?
            </div>
            <div className="confirm-actions">
              <button className="btn btn-secondary" onClick={() => setConfirmKill(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => handleKill(confirmKill)}>Kill Process</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`toast toast-${toast.type}`}>{toast.msg}</div>
      )}
    </div>
  );
}
