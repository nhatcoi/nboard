import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';

interface SystemInfoData {
  cpu_usage: number;
  cpu_count: number;
  cpu_per_core: number[];
  memory_used: number;
  memory_total: number;
  memory_percent: number;
  disks: DiskData[];
  network: NetworkData[];
  hostname: string;
  os_name: string;
  os_version: string;
  uptime: number;
}

interface DiskData {
  name: string;
  mount_point: string;
  total_space: number;
  available_space: number;
  used_space: number;
  usage_percent: number;
}

interface NetworkData {
  name: string;
  received: number;
  transmitted: number;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

function CircularGauge({ value, label, color, size = 140, strokeWidth = 8 }: {
  value: number;
  label: string;
  color: string;
  size?: number;
  strokeWidth?: number;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className="gauge-container" style={{ width: size, height: size }}>
      <svg className="gauge-svg" width={size} height={size}>
        <circle
          className="gauge-bg"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
        />
        <circle
          className="gauge-fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          stroke={color}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="gauge-text">
        <span className="gauge-value" style={{ color }}>{value.toFixed(0)}%</span>
        <span className="gauge-label">{label}</span>
      </div>
    </div>
  );
}

export default function SystemMonitor() {
  const [info, setInfo] = useState<SystemInfoData | null>(null);
  const [loading, setLoading] = useState(true);
  const [prevNetwork, setPrevNetwork] = useState<NetworkData[]>([]);
  const [networkSpeed, setNetworkSpeed] = useState({ rx: 0, tx: 0 });

  const fetchData = async () => {
    try {
      const data = await invoke<SystemInfoData>('get_system_info');
      
      // Calculate network speed
      if (prevNetwork.length > 0 && data.network.length > 0) {
        let totalRx = 0, totalTx = 0;
        data.network.forEach((net) => {
          const prev = prevNetwork.find(p => p.name === net.name);
          if (prev) {
            totalRx += Math.max(0, net.received - prev.received);
            totalTx += Math.max(0, net.transmitted - prev.transmitted);
          }
        });
        setNetworkSpeed({ rx: totalRx / 2, tx: totalTx / 2 }); // per second (2s interval)
      }
      
      setPrevNetwork(data.network);
      setInfo(data);
      setLoading(false);
    } catch (err) {
      console.error('Failed to get system info:', err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 2000);
    return () => clearInterval(interval);
  }, []);

  if (loading || !info) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        Loading system information...
      </div>
    );
  }

  const cpuColor = info.cpu_usage > 80 ? '#ef4444' : info.cpu_usage > 50 ? '#f59e0b' : '#7c5cfc';
  const memColor = info.memory_percent > 80 ? '#ef4444' : info.memory_percent > 60 ? '#f59e0b' : '#06b6d4';

  return (
    <div>
      {/* Gauges Row */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        <div className="stat-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <CircularGauge value={info.cpu_usage} label="CPU" color={cpuColor} />
          <div className="stat-detail" style={{ marginTop: 8 }}>
            {info.cpu_count} cores
          </div>
        </div>

        <div className="stat-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <CircularGauge value={info.memory_percent} label="RAM" color={memColor} />
          <div className="stat-detail" style={{ marginTop: 8 }}>
            {formatBytes(info.memory_used)} / {formatBytes(info.memory_total)}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Network</div>
          <div className="network-stats" style={{ flexDirection: 'column', gap: 12, marginTop: 8 }}>
            <div className="network-stat">
              <span className="network-arrow down">↓</span>
              <div>
                <div className="network-value">{formatBytes(networkSpeed.rx)}/s</div>
                <div className="network-label">Download</div>
              </div>
            </div>
            <div className="network-stat">
              <span className="network-arrow up">↑</span>
              <div>
                <div className="network-value">{formatBytes(networkSpeed.tx)}/s</div>
                <div className="network-label">Upload</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CPU Cores */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header">
          <div className="card-title">
            <span className="card-title-icon">⚡</span>
            CPU Cores
          </div>
        </div>
        <div className="cpu-cores-grid">
          {info.cpu_per_core.map((usage, i) => (
            <div className="cpu-core" key={i}>
              <div className="cpu-core-bar">
                <div
                  className="cpu-core-fill"
                  style={{ height: `${usage}%` }}
                />
              </div>
              <div className="cpu-core-value">{usage.toFixed(0)}%</div>
              <div className="cpu-core-label">C{i}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Disk Usage */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header">
          <div className="card-title">
            <span className="card-title-icon">💾</span>
            Disk Usage
          </div>
        </div>
        <div className="disk-list">
          {info.disks.filter(d => d.total_space > 0).map((disk, i) => (
            <div className="disk-item" key={i}>
              <div className="disk-info">
                <span className="disk-name">{disk.mount_point}</span>
                <span className="disk-size">
                  {formatBytes(disk.used_space)} / {formatBytes(disk.total_space)}
                </span>
              </div>
              <div className="progress-bar">
                <div
                  className={`progress-bar-fill disk ${disk.usage_percent > 85 ? 'danger' : ''}`}
                  style={{ width: `${disk.usage_percent}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* System Info */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <span className="card-title-icon">ℹ️</span>
            System Information
          </div>
        </div>
        <div className="info-grid">
          <div className="info-item">
            <div className="info-item-label">Hostname</div>
            <div className="info-item-value">{info.hostname}</div>
          </div>
          <div className="info-item">
            <div className="info-item-label">OS</div>
            <div className="info-item-value">{info.os_name}</div>
          </div>
          <div className="info-item">
            <div className="info-item-label">Version</div>
            <div className="info-item-value">{info.os_version}</div>
          </div>
          <div className="info-item">
            <div className="info-item-label">Uptime</div>
            <div className="info-item-value">{formatUptime(info.uptime)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
