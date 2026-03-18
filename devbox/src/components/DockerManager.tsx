import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';

interface ContainerData {
  id: string;
  name: string;
  image: string;
  status: string;
  state: string;
  ports: string;
  created: string;
}

interface ImageData {
  id: string;
  repository: string;
  tag: string;
  size: string;
  created: string;
}

export default function DockerManager() {
  const [tab, setTab] = useState<'containers' | 'images'>('containers');
  const [containers, setContainers] = useState<ContainerData[]>([]);
  const [images, setImages] = useState<ImageData[]>([]);
  const [loading, setLoading] = useState(true);
  const [logsModal, setLogsModal] = useState<{ id: string; name: string; logs: string } | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);

  const fetchContainers = async () => {
    try {
      const data = await invoke<ContainerData[]>('list_containers');
      setContainers(data);
    } catch (err) {
      console.error('Failed to list containers:', err);
    }
  };

  const fetchImages = async () => {
    try {
      const data = await invoke<ImageData[]>('list_images');
      setImages(data);
    } catch (err) {
      console.error('Failed to list images:', err);
    }
  };

  const fetchAll = async () => {
    setLoading(true);
    await Promise.all([fetchContainers(), fetchImages()]);
    setLoading(false);
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleAction = async (id: string, action: string) => {
    setActionLoading(`${id}-${action}`);
    try {
      await invoke<string>('container_action', { id, action });
      showToast(`Container ${action}ed successfully`, 'success');
      setTimeout(fetchContainers, 1000);
    } catch (err) {
      showToast(`Failed: ${err}`, 'error');
    }
    setActionLoading(null);
  };

  const handleLogs = async (id: string, name: string) => {
    try {
      const logs = await invoke<string>('get_container_logs', { id });
      setLogsModal({ id, name, logs });
    } catch (err) {
      showToast(`Failed to get logs: ${err}`, 'error');
    }
  };

  const showToast = (msg: string, type: string) => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const getStateBadge = (state: string) => {
    const s = state.toLowerCase();
    if (s === 'running') return <span className="badge badge-running"><span className="badge-dot" /> Running</span>;
    if (s === 'exited') return <span className="badge badge-stopped"><span className="badge-dot" /> Exited</span>;
    if (s === 'paused') return <span className="badge badge-warning"><span className="badge-dot" /> Paused</span>;
    return <span className="badge badge-info">{state}</span>;
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        Connecting to Docker...
      </div>
    );
  }

  return (
    <div>
      <div className="toolbar">
        <div className="tabs">
          <button className={`tab ${tab === 'containers' ? 'active' : ''}`} onClick={() => setTab('containers')}>
            📦 Containers ({containers.length})
          </button>
          <button className={`tab ${tab === 'images' ? 'active' : ''}`} onClick={() => setTab('images')}>
            🖼 Images ({images.length})
          </button>
        </div>
        <div className="toolbar-spacer" />
        <button className="refresh-btn" onClick={fetchAll}>
          <span className="refresh-icon">🔄</span> Refresh
        </button>
      </div>

      {tab === 'containers' && (
        containers.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🐳</div>
            <div className="empty-state-title">No containers found</div>
            <div className="empty-state-description">
              Docker might not be running, or there are no containers. Make sure Docker Desktop is started.
            </div>
          </div>
        ) : (
          <div className="card">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Image</th>
                  <th>Status</th>
                  <th>Ports</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {containers.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{c.name}</span>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>{c.id.substring(0, 12)}</div>
                    </td>
                    <td style={{ color: 'var(--accent-secondary)' }}>{c.image}</td>
                    <td>{getStateBadge(c.state)}</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: 11, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {c.ports || '—'}
                    </td>
                    <td>
                      <div className="btn-group">
                        {c.state.toLowerCase() === 'running' ? (
                          <button className="btn btn-danger btn-sm" disabled={actionLoading !== null}
                            onClick={() => handleAction(c.id, 'stop')}>
                            ⏹
                          </button>
                        ) : (
                          <button className="btn btn-success btn-sm" disabled={actionLoading !== null}
                            onClick={() => handleAction(c.id, 'start')}>
                            ▶
                          </button>
                        )}
                        <button className="btn btn-warning btn-sm" disabled={actionLoading !== null}
                          onClick={() => handleAction(c.id, 'restart')}>
                          🔄
                        </button>
                        <button className="btn btn-secondary btn-sm"
                          onClick={() => handleLogs(c.id, c.name)}>
                          📋
                        </button>
                        <button className="btn btn-danger btn-sm" disabled={actionLoading !== null}
                          onClick={() => handleAction(c.id, 'remove')}>
                          🗑
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'images' && (
        images.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🖼</div>
            <div className="empty-state-title">No images found</div>
            <div className="empty-state-description">
              No Docker images available locally.
            </div>
          </div>
        ) : (
          <div className="card">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Repository</th>
                  <th>Tag</th>
                  <th>ID</th>
                  <th>Size</th>
                </tr>
              </thead>
              <tbody>
                {images.map((img) => (
                  <tr key={img.id}>
                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{img.repository}</td>
                    <td><span className="badge badge-info">{img.tag}</span></td>
                    <td style={{ color: 'var(--text-muted)' }}>{img.id.substring(0, 12)}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{img.size}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {logsModal && (
        <div className="modal-overlay" onClick={() => setLogsModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">📋 Logs: {logsModal.name}</span>
              <button className="btn btn-secondary btn-sm" onClick={() => setLogsModal(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="terminal">{logsModal.logs || 'No logs available'}</div>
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
