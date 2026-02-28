/* ═══════════════════════════════════════════════════════
   Smart Queue — Login / Session Logic
   ═══════════════════════════════════════════════════════ */

// Dummy credentials
const CREDENTIALS = {
    user: { username: 'user', password: 'user123', redirect: '/user' },
    admin: { username: 'admin', password: 'admin123', redirect: '/admin' }
};

let currentRole = null;

// ─── If already logged in, redirect ───
(function checkExistingSession() {
    const session = sessionStorage.getItem('smartqueue_session');
    if (session) {
        try {
            const s = JSON.parse(session);
            if (s.role === 'user') window.location.href = '/user';
            else if (s.role === 'admin') window.location.href = '/admin';
        } catch (e) {
            sessionStorage.removeItem('smartqueue_session');
        }
    }
})();

// ─── Show Login Form ───
function showLoginForm(role) {
    currentRole = role;
    const overlay = document.getElementById('loginOverlay');
    const icon = document.getElementById('loginModalIcon');
    const title = document.getElementById('loginModalTitle');
    const subtitle = document.getElementById('loginModalSubtitle');
    const hint = document.getElementById('loginHintText');

    // Clear previous input
    document.getElementById('loginUsername').value = '';
    document.getElementById('loginPassword').value = '';
    document.getElementById('loginError').classList.remove('visible');

    if (role === 'admin') {
        icon.innerHTML = '<i data-lucide="shield" style="width:32px;height:32px;"></i>';
        title.textContent = 'Admin Login';
        subtitle.textContent = 'Enter your credentials to access the dashboard';
        hint.textContent = 'Demo: admin / admin123';
        icon.className = 'login-modal-icon admin-theme';
    } else {
        icon.innerHTML = '<i data-lucide="user" style="width:32px;height:32px;"></i>';
        title.textContent = 'User Login';
        subtitle.textContent = 'Enter your credentials to access the token kiosk';
        hint.textContent = 'Demo: user / user123';
        icon.className = 'login-modal-icon user-theme';
    }

    overlay.classList.add('active');
    if (window.lucide) window.lucide.createIcons();

    // Focus username
    setTimeout(() => document.getElementById('loginUsername').focus(), 300);
}

// ─── Hide Login Form ───
function hideLoginForm() {
    document.getElementById('loginOverlay').classList.remove('active');
    currentRole = null;
}

// ─── Handle Login ───
function handleLogin() {
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    const errorEl = document.getElementById('loginError');
    const errorText = document.getElementById('loginErrorText');

    if (!username || !password) {
        errorText.textContent = 'Please fill in all fields';
        errorEl.classList.add('visible');
        return;
    }

    const cred = CREDENTIALS[currentRole];
    if (username === cred.username && password === cred.password) {
        // Store session
        sessionStorage.setItem('smartqueue_session', JSON.stringify({
            role: currentRole,
            username: username,
            loggedInAt: new Date().toISOString()
        }));

        // Redirect
        window.location.href = cred.redirect;
    } else {
        errorText.textContent = 'Invalid username or password';
        errorEl.classList.add('visible');

        // Shake animation
        const modal = document.querySelector('.login-modal');
        modal.classList.add('shake');
        setTimeout(() => modal.classList.remove('shake'), 600);
    }
}

// ─── Enter key support ───
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('loginPassword').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleLogin();
        }
    });
    document.getElementById('loginUsername').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            document.getElementById('loginPassword').focus();
        }
    });

    // Close on overlay click
    document.getElementById('loginOverlay').addEventListener('click', (e) => {
        if (e.target === e.currentTarget) hideLoginForm();
    });

    // ESC to close
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') hideLoginForm();
    });
});

// ─── Session Guard (used by protected pages) ───
function checkSession(requiredRole) {
    const session = sessionStorage.getItem('smartqueue_session');
    if (!session) {
        window.location.href = '/';
        return false;
    }
    try {
        const s = JSON.parse(session);
        // Allow any logged-in role to access (optional: enforce requiredRole)
        return true;
    } catch (e) {
        sessionStorage.removeItem('smartqueue_session');
        window.location.href = '/';
        return false;
    }
}

function logout() {
    sessionStorage.removeItem('smartqueue_session');
    window.location.href = '/';
}
