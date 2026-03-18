import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';

interface SavedCommandData {
  id: string;
  label: string;
  command: string;
  category: string;
}

export default function CliRunner() {
  const [command, setCommand] = useState('');
  const [output, setOutput] = useState('');
  const [running, setRunning] = useState(false);
  const [savedCommands, setSavedCommands] = useState<SavedCommandData[]>([]);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [saveLabel, setSaveLabel] = useState('');
  const [saveCategory, setSaveCategory] = useState('general');
  const [history, setHistory] = useState<string[]>([]);
  const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);

  useEffect(() => {
    loadSavedCommands();
  }, []);

  const loadSavedCommands = async () => {
    try {
      const data = await invoke<SavedCommandData[]>('get_saved_commands');
      setSavedCommands(data);
    } catch (err) {
      console.error('Failed to load saved commands:', err);
    }
  };

  const runCommand = async (cmd?: string) => {
    const cmdToRun = cmd || command;
    if (!cmdToRun.trim()) return;
    
    setRunning(true);
    setOutput(`$ ${cmdToRun}\n\n`);
    
    try {
      const result = await invoke<string>('run_shell_command', { cmd: cmdToRun });
      setOutput(prev => prev + result);
    } catch (err) {
      setOutput(prev => prev + `Error: ${err}`);
    }
    
    setRunning(false);
    
    // Add to history
    setHistory(prev => {
      const newHistory = [cmdToRun, ...prev.filter(h => h !== cmdToRun)].slice(0, 20);
      return newHistory;
    });
  };

  const handleSave = async () => {
    if (!command.trim() || !saveLabel.trim()) return;

    try {
      const id = Date.now().toString();
      await invoke('save_command', {
        id,
        label: saveLabel,
        command: command,
        category: saveCategory,
      });
      showToast('Command saved!', 'success');
      setShowSaveForm(false);
      setSaveLabel('');
      loadSavedCommands();
    } catch (err) {
      showToast(`Failed to save: ${err}`, 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await invoke('delete_saved_command', { id });
      showToast('Command deleted', 'success');
      loadSavedCommands();
    } catch (err) {
      showToast(`Failed to delete: ${err}`, 'error');
    }
  };

  const showToast = (msg: string, type: string) => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      runCommand();
    }
  };

  // Group saved commands by category
  const grouped = savedCommands.reduce((acc, cmd) => {
    const cat = cmd.category || 'general';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(cmd);
    return acc;
  }, {} as Record<string, SavedCommandData[]>);

  return (
    <div>
      {/* Command Input */}
      <div className="cli-input-row">
        <input
          className="input"
          placeholder="Enter command... (e.g. npm run dev, docker ps)"
          value={command}
          onChange={e => setCommand(e.target.value)}
          onKeyDown={handleKeyDown}
          style={{ fontFamily: 'var(--font-mono)' }}
        />
        <button
          className="btn btn-primary"
          onClick={() => runCommand()}
          disabled={running || !command.trim()}
        >
          {running ? <span className="loading-spinner" /> : '▶'} Run
        </button>
        <button
          className="btn btn-secondary"
          onClick={() => setShowSaveForm(!showSaveForm)}
          disabled={!command.trim()}
        >
          💾
        </button>
      </div>

      {/* Save Form */}
      {showSaveForm && (
        <div className="card" style={{ marginBottom: 16, padding: 16 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.8px' }}>Label</div>
              <input
                className="input"
                placeholder="Command name..."
                value={saveLabel}
                onChange={e => setSaveLabel(e.target.value)}
              />
            </div>
            <div style={{ width: 140 }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.8px' }}>Category</div>
              <select
                className="input"
                value={saveCategory}
                onChange={e => setSaveCategory(e.target.value)}
                style={{ fontFamily: 'var(--font-sans)' }}
              >
                <option value="general">General</option>
                <option value="docker">Docker</option>
                <option value="git">Git</option>
                <option value="npm">NPM</option>
                <option value="project">Project</option>
              </select>
            </div>
            <button className="btn btn-primary" onClick={handleSave}>
              Save
            </button>
          </div>
        </div>
      )}

      {/* Output Terminal */}
      {output && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>OUTPUT</span>
            <button className="btn btn-secondary btn-sm" onClick={() => setOutput('')}>Clear</button>
          </div>
          <div className="terminal">{output}</div>
        </div>
      )}

      {/* Saved Commands */}
      {savedCommands.length > 0 && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <span className="card-title-icon">⭐</span>
              Saved Commands
            </div>
          </div>
          {Object.entries(grouped).map(([category, cmds]) => (
            <div key={category} style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: 8, fontWeight: 600 }}>
                {category}
              </div>
              <div className="saved-commands">
                {cmds.map(cmd => (
                  <div className="saved-command-item" key={cmd.id}>
                    <div style={{ flex: 1 }} onClick={() => { setCommand(cmd.command); }}>
                      <div className="saved-command-label">{cmd.label}</div>
                      <div className="saved-command-cmd">{cmd.command}</div>
                    </div>
                    <div className="saved-command-actions">
                      <button className="btn btn-primary btn-sm" onClick={() => runCommand(cmd.command)}>▶</button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDelete(cmd.id)}>✕</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* History */}
      {history.length > 0 && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="card-header">
            <div className="card-title">
              <span className="card-title-icon">🕐</span>
              Recent Commands
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => setHistory([])}>Clear</button>
          </div>
          <div className="saved-commands">
            {history.map((cmd, i) => (
              <div className="saved-command-item" key={i} onClick={() => { setCommand(cmd); }}>
                <div className="saved-command-cmd" style={{ color: 'var(--text-secondary)' }}>
                  $ {cmd}
                </div>
                <button className="btn btn-primary btn-sm" onClick={(e) => { e.stopPropagation(); runCommand(cmd); }}>▶</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {toast && (
        <div className={`toast toast-${toast.type}`}>{toast.msg}</div>
      )}
    </div>
  );
}
