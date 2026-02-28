const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDB } = require('./modules/database');
const queue = require('./modules/queue');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Middleware ───
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'), { index: false }));

// ─── Initialize Database ───
initDB();

// ─── API Routes ───

// POST /token — Generate a new queue token
app.post('/token', (req, res) => {
    try {
        const { name } = req.body;
        const result = queue.generateToken(name);
        res.status(201).json(result);
    } catch (err) {
        console.error('Error generating token:', err);
        res.status(500).json({ success: false, message: 'Failed to generate token' });
    }
});

// GET /queue/status — Get current queue status
app.get('/queue/status', (req, res) => {
    try {
        const status = queue.getQueueStatus();
        res.json(status);
    } catch (err) {
        console.error('Error getting queue status:', err);
        res.status(500).json({ success: false, message: 'Failed to get queue status' });
    }
});

// PUT /queue/next — Call next token
app.put('/queue/next', (req, res) => {
    try {
        const result = queue.callNextToken();
        res.json(result);
    } catch (err) {
        console.error('Error calling next token:', err);
        res.status(500).json({ success: false, message: 'Failed to call next token' });
    }
});

// POST /queue/reset — Reset queue
app.post('/queue/reset', (req, res) => {
    try {
        const result = queue.resetQueue();
        res.json(result);
    } catch (err) {
        console.error('Error resetting queue:', err);
        res.status(500).json({ success: false, message: 'Failed to reset queue' });
    }
});

// GET /token/:tokenNumber — Get specific token info
app.get('/token/:tokenNumber', (req, res) => {
    try {
        const result = queue.getTokenInfo(req.params.tokenNumber);
        res.json(result);
    } catch (err) {
        console.error('Error getting token info:', err);
        res.status(500).json({ success: false, message: 'Failed to get token info' });
    }
});

// ─── Serve Pages ───
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'landing.html'));
});

app.get('/user', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// ─── Start Server (local dev only, Vercel uses module.exports) ───
if (!process.env.VERCEL) {
    app.listen(PORT, () => {
        console.log(`\nSmart Queue Management System`);
        console.log(`   Server:    http://localhost:${PORT}`);
        console.log(`   User View: http://localhost:${PORT}`);
        console.log(`   Admin:     http://localhost:${PORT}/admin\n`);
    });
}

// Export for Vercel serverless
module.exports = app;
