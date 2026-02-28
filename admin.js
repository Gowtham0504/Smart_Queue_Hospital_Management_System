/* ═══════════════════════════════════════════════════════
   Smart Queue — Admin Dashboard Client Logic
   ═══════════════════════════════════════════════════════ */

const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ? 'http://localhost:3000'
  : '';
let pollInterval = null;

// ─── Initialize ───
document.addEventListener('DOMContentLoaded', () => {
  fetchStatus();
  pollInterval = setInterval(fetchStatus, 3000);
});

// ─── Call Next Token ───
async function handleCallNext() {
  const btn = document.getElementById('callNextBtn');
  btn.disabled = true;
  btn.innerHTML = '<i data-lucide="loader" style="width:20px;height:20px;animation:spin 1s linear infinite;"></i> Calling...';
  refreshIcons();

  try {
    const res = await fetch(`${API_BASE}/queue/next`, { method: 'PUT' });
    const data = await res.json();

    if (data.success) {
      showToast('success', `Now serving Token #${data.nowServing.tokenNumber} \u2014 ${data.nowServing.name}`);
      fetchStatus();
    } else {
      showToast('info', data.message || 'No tokens in queue');
    }
  } catch (err) {
    showToast('error', 'Connection error. Is the server running on port 3000?');
    console.error('Call next error:', err);
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i data-lucide="skip-forward" style="width:20px;height:20px;"></i> Call Next Token';
    refreshIcons();
  }
}

// ─── Reset Queue ───
function openResetModal() {
  document.getElementById('resetModal').classList.add('active');
}

function closeResetModal() {
  document.getElementById('resetModal').classList.remove('active');
}

async function confirmReset() {
  closeResetModal();

  try {
    const res = await fetch(`${API_BASE}/queue/reset`, { method: 'POST' });
    const data = await res.json();

    if (data.success) {
      showToast('success', `Queue reset! ${data.archived} tokens archived.`);
      fetchStatus();
    } else {
      showToast('error', data.message || 'Failed to reset queue');
    }
  } catch (err) {
    showToast('error', 'Connection error. Is the server running on port 3000?');
    console.error('Reset error:', err);
  }
}

// ─── Fetch Queue Status ───
async function fetchStatus() {
  try {
    const res = await fetch(`${API_BASE}/queue/status`);
    const data = await res.json();
    updateDashboard(data);
  } catch (err) {
    console.error('Fetch status error:', err);
  }
}

// ─── Update Dashboard ───
function updateDashboard(data) {
  // Now Serving
  const numEl = document.getElementById('nowServingNumber');
  const nameEl = document.getElementById('nowServingName');

  if (data.nowServing) {
    numEl.textContent = data.nowServing.tokenNumber;
    nameEl.textContent = data.nowServing.name || 'Token #' + data.nowServing.tokenNumber;
  } else {
    numEl.textContent = '\u2014';
    nameEl.textContent = 'No token being served';
  }

  // Stats
  document.getElementById('statCurrentToken').textContent = data.currentToken || 0;
  document.getElementById('statWaiting').textContent = data.totalWaiting || 0;
  document.getElementById('statServed').textContent = data.totalServed || 0;
  document.getElementById('statAvgTime').textContent = data.estimatedWaitPerToken || '2 min';

  // Waiting List
  renderWaitingList(data.waitingList || []);

  // History
  renderHistory(data.recentHistory || []);
}

// ─── Render Waiting List ───
function renderWaitingList(waitingList) {
  const section = document.getElementById('waitingListSection');

  if (!waitingList.length) {
    section.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon"><i data-lucide="armchair" style="width:48px;height:48px;"></i></div>
        <div class="empty-state-text">No one is waiting</div>
      </div>`;
    refreshIcons();
    return;
  }

  const rows = waitingList.map((item, i) => `
    <tr class="slide-up" style="animation-delay:${i * 0.05}s">
      <td>
        <span style="font-family:var(--font-mono);font-weight:700;color:var(--text-primary);font-size:16px;">
          #${item.tokenNumber}
        </span>
      </td>
      <td style="color:var(--text-primary);font-weight:500;">${item.name || 'Walk-in'}</td>
      <td>
        <span class="badge badge-waiting"><i data-lucide="clock" style="width:12px;height:12px;"></i> ${item.waitingTime || '\u2014'}</span>
      </td>
    </tr>
  `).join('');

  section.innerHTML = `
    <div class="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>Token</th>
            <th>Name</th>
            <th>Waiting</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
  refreshIcons();
}

// ─── Render History ───
function renderHistory(history) {
  const section = document.getElementById('historySection');

  if (!history.length) {
    section.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon"><i data-lucide="scroll" style="width:48px;height:48px;"></i></div>
        <div class="empty-state-text">No history yet</div>
      </div>`;
    refreshIcons();
    return;
  }

  const actionConfig = {
    token_generated: { icon: 'ticket', badge: 'badge-generated', label: 'Generated' },
    served: { icon: 'check-circle', badge: 'badge-served', label: 'Served' },
    called: { icon: 'megaphone', badge: 'badge-serving', label: 'Called' },
    reset: { icon: 'refresh-ccw', badge: 'badge-reset', label: 'Reset' }
  };

  const items = history.map(h => {
    const config = actionConfig[h.action] || { icon: 'activity', badge: '', label: h.action };
    const time = new Date(h.timestamp).toLocaleTimeString();
    const detail = h.tokenNumber ? `Token #${h.tokenNumber}` : (h.details || 'Queue action');

    return `
      <div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--border-glass);">
        <span style="color:var(--text-secondary);"><i data-lucide="${config.icon}" style="width:18px;height:18px;"></i></span>
        <div style="flex:1;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-size:13px;color:var(--text-primary);font-weight:500;">${detail}</span>
            <span class="badge ${config.badge}">${config.label}</span>
          </div>
          <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">
            ${h.name ? h.name + ' · ' : ''}${time}
          </div>
        </div>
      </div>`;
  }).join('');

  section.innerHTML = items;
  refreshIcons();
}

// ─── Toast Notification ───
function showToast(type, message) {
  const container = document.getElementById('toastContainer');
  const iconMap = { success: 'check-circle', error: 'alert-circle', info: 'info' };

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span class="toast-icon"><i data-lucide="${iconMap[type] || 'info'}" style="width:20px;height:20px;"></i></span>
    <span class="toast-message">${message}</span>
  `;

  container.appendChild(toast);
  refreshIcons();

  setTimeout(() => {
    toast.style.animation = 'slideOut 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// ─── Refresh Lucide Icons ───
function refreshIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}
