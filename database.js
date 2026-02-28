const fs = require('fs');
const path = require('path');

const IS_VERCEL = process.env.VERCEL === '1' || process.env.VERCEL_ENV;
const DB_PATH = IS_VERCEL
    ? path.join('/tmp', 'db.json')
    : path.join(__dirname, '..', 'db.json');

const DEFAULT_DB = {
    users: [],
    tokens: [],
    queueStatus: {
        currentToken: 0,
        nextTokenNumber: 1,
        totalServed: 0,
        avgServiceTime: 120,
        isActive: true,
        lastResetAt: null
    },
    queueHistory: []
};

// In-memory fallback for serverless environments
let memoryDB = null;

function initDB() {
    if (IS_VERCEL) {
        // Use in-memory DB on Vercel (serverless functions have ephemeral /tmp)
        try {
            if (fs.existsSync(DB_PATH)) {
                const raw = fs.readFileSync(DB_PATH, 'utf-8');
                memoryDB = JSON.parse(raw);
            } else {
                memoryDB = JSON.parse(JSON.stringify(DEFAULT_DB));
                fs.writeFileSync(DB_PATH, JSON.stringify(memoryDB, null, 2), 'utf-8');
            }
        } catch {
            memoryDB = JSON.parse(JSON.stringify(DEFAULT_DB));
        }
        console.log('Database initialized (serverless mode)');
    } else {
        if (!fs.existsSync(DB_PATH)) {
            fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULT_DB, null, 2), 'utf-8');
            console.log('Database initialized at', DB_PATH);
        }
    }
}

function readDB() {
    if (IS_VERCEL) {
        if (!memoryDB) initDB();
        return JSON.parse(JSON.stringify(memoryDB));
    }

    try {
        const raw = fs.readFileSync(DB_PATH, 'utf-8');
        return JSON.parse(raw);
    } catch (err) {
        console.error('Error reading database:', err.message);
        fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULT_DB, null, 2), 'utf-8');
        return JSON.parse(JSON.stringify(DEFAULT_DB));
    }
}

function writeDB(data) {
    if (IS_VERCEL) {
        memoryDB = JSON.parse(JSON.stringify(data));
        try {
            fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
        } catch { /* /tmp may fail, in-memory is fine */ }
        return true;
    }

    try {
        fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
        return true;
    } catch (err) {
        console.error('Error writing database:', err.message);
        return false;
    }
}

module.exports = { initDB, readDB, writeDB };
