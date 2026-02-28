/* ═══════════════════════════════════════════════════════
   Smart Queue — User Kiosk Client Logic
   ═══════════════════════════════════════════════════════ */

const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:3000'
    : '';
let myToken = null;
let pollInterval = null;

// ─── Initialize ───
document.addEventListener('DOMContentLoaded', () => {
    // Restore saved token from localStorage
    const saved = localStorage.getItem('smartqueue_mytoken');
    if (saved) {
        try {
            myToken = JSON.parse(saved);
            showMyToken();
        } catch (e) {
            localStorage.removeItem('smartqueue_mytoken');
        }
    }

    // Start polling
    fetchStatus();
    pollInterval = setInterval(fetchStatus, 3000);

    // Enter key submits form
    document.getElementById('nameInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleGenerateToken();
        }
    });
});

// ─── Generate Token ───
async function handleGenerateToken() {
    const nameInput = document.getElementById('nameInput');
    const btn = document.getElementById('getTokenBtn');
    const name = nameInput.value.trim();

    btn.disabled = true;
    btn.innerHTML = '<i data-lucide="loader" style="width:18px;height:18px;animation:spin 1s linear infinite;"></i> Generating...';
    refreshIcons();

    try {
        const res = await fetch(`${API_BASE}/token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: name || 'Walk-in' })
        });

        const data = await res.json();

        if (data.success) {
            myToken = {
                tokenNumber: data.token.tokenNumber,
                name: data.token.name,
                position: data.position,
                estimatedWait: data.estimatedWait,
                status: data.token.status
            };

            localStorage.setItem('smartqueue_mytoken', JSON.stringify(myToken));
            showMyToken();
            nameInput.value = '';
            showToast('success', `Token #${myToken.tokenNumber} generated! Position: ${data.position}`);
            fetchStatus();
        } else {
            showToast('error', data.message || 'Failed to generate token');
        }
    } catch (err) {
        showToast('error', 'Connection error. Is the server running on port 3000?');
        console.error('Generate token error:', err);
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i data-lucide="plus-circle" style="width:18px;height:18px;"></i> Get Token';
        refreshIcons();
    }
}

// ─── Show My Token ───
function showMyToken() {
    const section = document.getElementById('myTokenSection');
    section.classList.add('visible');
    document.getElementById('myTokenNumber').textContent = myToken.tokenNumber;
    document.getElementById('myTokenPosition').textContent = myToken.position || '\u2014';
    document.getElementById('myTokenWait').textContent = myToken.estimatedWait || '\u2014';
    updateMyTokenStatus(myToken.status);
}

// ─── Update My Token Status ───
function updateMyTokenStatus(status) {
    const el = document.getElementById('myTokenStatus');
    el.className = 'my-token-status ' + status;

    const statusMap = {
        waiting: '<i data-lucide="clock" style="width:14px;height:14px;"></i> Waiting',
        serving: '<i data-lucide="bell-ring" style="width:14px;height:14px;"></i> It\'s Your Turn!',
        served: '<i data-lucide="check-circle" style="width:14px;height:14px;"></i> Served',
        cancelled: '<i data-lucide="x-circle" style="width:14px;height:14px;"></i> Cancelled'
    };

    el.innerHTML = statusMap[status] || status;
    refreshIcons();
}

// ─── Fetch Queue Status ───
async function fetchStatus() {
    try {
        const res = await fetch(`${API_BASE}/queue/status`);
        const data = await res.json();
        updateDisplay(data);
    } catch (err) {
        console.error('Fetch status error:', err);
    }
}

// ─── Update Display ───
function updateDisplay(data) {
    // Now Serving
    const numEl = document.getElementById('nowServingNumber');
    const nameEl = document.getElementById('nowServingName');

    if (data.nowServing) {
        numEl.textContent = data.nowServing.tokenNumber;
        nameEl.textContent = data.nowServing.name || 'Token #' + data.nowServing.tokenNumber;
    } else if (data.currentToken > 0) {
        numEl.textContent = data.currentToken;
        nameEl.textContent = 'Processing...';
    } else {
        numEl.textContent = '\u2014';
        nameEl.textContent = 'Waiting for queue to start';
    }

    // Stats
    document.getElementById('statWaiting').textContent = data.totalWaiting || 0;
    document.getElementById('statServed').textContent = data.totalServed || 0;
    document.getElementById('statAvgTime').textContent = data.estimatedWaitPerToken || '\u2014';
    document.getElementById('statCurrentToken').textContent = data.currentToken || 0;

    // Update my token if exists
    if (myToken && data.allTokens) {
        const found = data.allTokens.find(t => t.tokenNumber === myToken.tokenNumber);
        if (found) {
            myToken.status = found.status;
            updateMyTokenStatus(found.status);

            if (found.status === 'waiting') {
                const waitingList = data.allTokens.filter(t => t.status === 'waiting');
                const pos = waitingList.findIndex(t => t.tokenNumber === myToken.tokenNumber) + 1;
                myToken.position = pos;
                myToken.estimatedWait = pos > 0
                    ? formatEstimate(pos * data.avgServiceTime)
                    : '\u2014';
                document.getElementById('myTokenPosition').textContent = pos || '\u2014';
                document.getElementById('myTokenWait').textContent = myToken.estimatedWait;
            } else if (found.status === 'serving') {
                document.getElementById('myTokenPosition').textContent = '#1';
                document.getElementById('myTokenWait').textContent = 'Now!';
            } else {
                document.getElementById('myTokenPosition').textContent = '\u2014';
                document.getElementById('myTokenWait').textContent = '\u2014';
            }

            localStorage.setItem('smartqueue_mytoken', JSON.stringify(myToken));
        } else {
            myToken = null;
            localStorage.removeItem('smartqueue_mytoken');
            document.getElementById('myTokenSection').classList.remove('visible');
        }
    }

    // Recent Activity
    renderRecentActivity(data.recentHistory || []);
}

// ─── Render Recent Activity ───
function renderRecentActivity(history) {
    const section = document.getElementById('recentActivitySection');

    if (!history.length) {
        section.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon"><i data-lucide="scroll" style="width:48px;height:48px;"></i></div>
        <div class="empty-state-text">No activity yet</div>
      </div>`;
        refreshIcons();
        return;
    }

    const iconMap = {
        token_generated: 'ticket',
        served: 'check-circle',
        called: 'megaphone',
        reset: 'refresh-ccw'
    };

    const items = history.slice(0, 10).map(h => {
        const icon = iconMap[h.action] || 'activity';
        const time = new Date(h.timestamp).toLocaleTimeString();
        const label = formatAction(h);

        return `<div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--border-glass);">
      <span style="color:var(--text-secondary);"><i data-lucide="${icon}" style="width:18px;height:18px;"></i></span>
      <div style="flex:1;">
        <div style="font-size:13px;color:var(--text-primary);font-weight:500;">${label}</div>
        <div style="font-size:11px;color:var(--text-muted);">${time}</div>
      </div>
    </div>`;
    }).join('');

    section.innerHTML = items;
    refreshIcons();
}

// ─── Format Action Label ───
function formatAction(h) {
    switch (h.action) {
        case 'token_generated':
            return `Token #${h.tokenNumber} generated for ${h.name || 'Walk-in'}`;
        case 'served':
            return `Token #${h.tokenNumber} served`;
        case 'called':
            return `Token #${h.tokenNumber} called \u2014 ${h.name || 'Walk-in'}`;
        case 'reset':
            return 'Queue was reset';
        default:
            return h.action;
    }
}

// ─── Format Estimate ───
function formatEstimate(seconds) {
    if (!seconds || seconds <= 0) return '\u2014';
    if (seconds < 60) return `${Math.round(seconds)} sec`;
    const mins = Math.floor(seconds / 60);
    if (mins < 60) return `${mins} min`;
    const hrs = Math.floor(mins / 60);
    return `${hrs} hr ${mins % 60} min`;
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
