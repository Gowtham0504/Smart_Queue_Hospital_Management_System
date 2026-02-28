const { v4: uuidv4 } = require('uuid');
const { readDB, writeDB } = require('./database');

/**
 * Generate a new queue token
 */
function generateToken(name = 'Walk-in') {
    const db = readDB();
    const tokenNumber = db.queueStatus.nextTokenNumber;
    const userId = uuidv4();

    // Create user entry
    const user = {
        id: userId,
        name: name || 'Walk-in',
        role: 'user',
        createdAt: new Date().toISOString()
    };

    // Create token entry
    const token = {
        id: uuidv4(),
        tokenNumber,
        userId,
        name: user.name,
        status: 'waiting',
        createdAt: new Date().toISOString(),
        servedAt: null,
        completedAt: null
    };

    // Update database
    db.users.push(user);
    db.tokens.push(token);
    db.queueStatus.nextTokenNumber = tokenNumber + 1;

    // Log to history
    db.queueHistory.push({
        id: uuidv4(),
        action: 'token_generated',
        tokenNumber,
        name: user.name,
        performedBy: 'user',
        timestamp: new Date().toISOString()
    });

    writeDB(db);

    // Calculate position and estimated wait
    const waitingTokens = db.tokens.filter(t => t.status === 'waiting');
    const position = waitingTokens.findIndex(t => t.id === token.id) + 1;
    const estimatedWaitSeconds = position * db.queueStatus.avgServiceTime;

    return {
        success: true,
        token,
        position,
        estimatedWait: formatTime(estimatedWaitSeconds)
    };
}

/**
 * Get current queue status
 */
function getQueueStatus() {
    const db = readDB();

    const waitingTokens = db.tokens.filter(t => t.status === 'waiting');
    const servingToken = db.tokens.find(t => t.status === 'serving');
    const servedTokens = db.tokens.filter(t => t.status === 'served');

    // Get recent history (last 20 entries)
    const recentHistory = db.queueHistory
        .slice(-20)
        .reverse();

    return {
        currentToken: db.queueStatus.currentToken,
        nowServing: servingToken || null,
        totalWaiting: waitingTokens.length,
        totalServed: servedTokens.length,
        avgServiceTime: db.queueStatus.avgServiceTime,
        estimatedWaitPerToken: formatTime(db.queueStatus.avgServiceTime),
        isActive: db.queueStatus.isActive,
        waitingList: waitingTokens.map(t => ({
            tokenNumber: t.tokenNumber,
            name: t.name,
            waitingSince: t.createdAt,
            waitingTime: getTimeDiff(t.createdAt)
        })),
        recentHistory,
        allTokens: db.tokens
    };
}

/**
 * Call next token in queue
 */
function callNextToken() {
    const db = readDB();

    // Mark current serving token as "served"
    const currentServing = db.tokens.find(t => t.status === 'serving');
    if (currentServing) {
        currentServing.status = 'served';
        currentServing.completedAt = new Date().toISOString();

        // Update average service time
        const serviceTime = (new Date(currentServing.completedAt) - new Date(currentServing.servedAt)) / 1000;
        const servedCount = db.tokens.filter(t => t.status === 'served').length;
        db.queueStatus.avgServiceTime = Math.round(
            ((db.queueStatus.avgServiceTime * (servedCount - 1)) + serviceTime) / servedCount
        );
        db.queueStatus.totalServed = servedCount;

        // Log served action
        db.queueHistory.push({
            id: uuidv4(),
            action: 'served',
            tokenNumber: currentServing.tokenNumber,
            name: currentServing.name,
            performedBy: 'admin',
            timestamp: new Date().toISOString()
        });
    }

    // Find next waiting token
    const nextToken = db.tokens.find(t => t.status === 'waiting');
    if (!nextToken) {
        db.queueStatus.currentToken = 0;
        writeDB(db);
        return {
            success: false,
            message: 'No tokens waiting in queue',
            served: currentServing || null
        };
    }

    // Advance to next token
    nextToken.status = 'serving';
    nextToken.servedAt = new Date().toISOString();
    db.queueStatus.currentToken = nextToken.tokenNumber;

    // Log calling action
    db.queueHistory.push({
        id: uuidv4(),
        action: 'called',
        tokenNumber: nextToken.tokenNumber,
        name: nextToken.name,
        performedBy: 'admin',
        timestamp: new Date().toISOString()
    });

    writeDB(db);

    return {
        success: true,
        served: currentServing || null,
        nowServing: nextToken,
        remainingWaiting: db.tokens.filter(t => t.status === 'waiting').length
    };
}

/**
 * Reset the entire queue
 */
function resetQueue() {
    const db = readDB();
    const archivedCount = db.tokens.length;

    // Log reset to history
    db.queueHistory.push({
        id: uuidv4(),
        action: 'reset',
        tokenNumber: null,
        name: null,
        performedBy: 'admin',
        details: `Queue reset. ${archivedCount} tokens archived.`,
        timestamp: new Date().toISOString()
    });

    // Clear tokens but keep history
    db.tokens = [];
    db.users = [];

    // Reset queue status
    db.queueStatus = {
        currentToken: 0,
        nextTokenNumber: 1,
        totalServed: 0,
        avgServiceTime: 120,
        isActive: true,
        lastResetAt: new Date().toISOString()
    };

    writeDB(db);

    return {
        success: true,
        archived: archivedCount,
        message: 'Queue has been reset successfully'
    };
}

/**
 * Get token info by token number
 */
function getTokenInfo(tokenNumber) {
    const db = readDB();
    const token = db.tokens.find(t => t.tokenNumber === parseInt(tokenNumber));
    if (!token) {
        return { success: false, message: 'Token not found' };
    }

    const waitingTokens = db.tokens.filter(t => t.status === 'waiting');
    const position = token.status === 'waiting'
        ? waitingTokens.findIndex(t => t.id === token.id) + 1
        : 0;

    return {
        success: true,
        token,
        position,
        estimatedWait: position > 0 ? formatTime(position * db.queueStatus.avgServiceTime) : 'N/A'
    };
}

// ─── Utility Functions ───

function formatTime(seconds) {
    if (seconds < 60) return `${Math.round(seconds)} sec`;
    const mins = Math.floor(seconds / 60);
    const secs = Math.round(seconds % 60);
    if (mins < 60) return secs > 0 ? `${mins} min ${secs} sec` : `${mins} min`;
    const hrs = Math.floor(mins / 60);
    const remainMins = mins % 60;
    return `${hrs} hr ${remainMins} min`;
}

function getTimeDiff(isoString) {
    const diff = (Date.now() - new Date(isoString).getTime()) / 1000;
    return formatTime(diff);
}

module.exports = {
    generateToken,
    getQueueStatus,
    callNextToken,
    resetQueue,
    getTokenInfo
};
