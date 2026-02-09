// @ts-check
import { GoogleAuth } from './lib/google-auth.js';

// DOM Elements
const configSection = /** @type {HTMLElement} */ (document.getElementById('config-section'));
const authSection = /** @type {HTMLElement} */ (document.getElementById('auth-section'));
const mainSection = /** @type {HTMLElement} */ (document.getElementById('main-section'));
const configForm = /** @type {HTMLFormElement} */ (document.getElementById('config-form'));
const clientIdInput = /** @type {HTMLInputElement} */ (document.getElementById('client-id'));
const sheetNameInput = /** @type {HTMLInputElement} */ (document.getElementById('sheet-name'));
const authBtn = /** @type {HTMLButtonElement} */ (document.getElementById('auth-btn'));
const resetConfigBtn = /** @type {HTMLButtonElement} */ (document.getElementById('reset-config-btn'));
const incrementBtn = /** @type {HTMLButtonElement} */ (document.getElementById('increment-btn'));
const refreshBtn = /** @type {HTMLButtonElement} */ (document.getElementById('refresh-btn'));
const signoutBtn = /** @type {HTMLButtonElement} */ (document.getElementById('signout-btn'));
const counterValueEl = /** @type {HTMLElement} */ (document.getElementById('counter-value'));
const statusIndicator = /** @type {HTMLElement} */ (document.getElementById('status-indicator'));
const loadingScreen = /** @type {HTMLElement} */ (document.getElementById('loading-screen'));
const loadingText = /** @type {HTMLElement} */ (document.getElementById('loading-text'));
const logConsole = /** @type {HTMLElement} */ (document.getElementById('log-console'));
const displayClientIdEl = /** @type {HTMLElement} */ (document.getElementById('display-client-id'));

// State
const STATE = {
    clientId: localStorage.getItem('google_client_id') || '',
    sheetName: localStorage.getItem('google_sheet_name') || 'MyApp_DB_Sheet',
    spreadsheetId: /** @type {string|null} */ (null),
    currentValue: 0,
    isAuthorized: false,
};

// Initialize Auth Module
const auth = new GoogleAuth();

// Logging Helper
/**
 * @param {string} message 
 * @param {'info'|'success'|'error'} type 
 */
function log(message, type = 'info') {
    if (!logConsole) return;
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
    logConsole.prepend(entry);
    console.log(`[${type}] ${message}`);
}

// UI Helpers
/**
 * @param {HTMLElement} section 
 */
function showSection(section) {
    if (!configSection || !authSection || !mainSection) return;
    [configSection, authSection, mainSection].forEach(s => s.classList.add('hidden'));
    section.classList.remove('hidden');
}

/**
 * @param {string} status 
 * @param {'offline'|'connected'|'error'} type 
 */
function updateStatus(status, type = 'offline') {
    if (!statusIndicator) return;
    statusIndicator.textContent = status;
    statusIndicator.className = `status ${type}`;
}

/**
 * Show detailed loading screen
 * @param {string} message 
 */
function setLoading(message) {
    if (loadingText) loadingText.textContent = message;
    if (loadingScreen) loadingScreen.classList.remove('hidden');
}

/**
 * Hide loading screen
 */
function hideLoading() {
    if (loadingScreen) loadingScreen.classList.add('hidden');
}

/**
 * Update the Client ID display in the UI
 * @param {string} clientId 
 */
function updateClientIdDisplay(clientId) {
    if (displayClientIdEl) {
        displayClientIdEl.textContent = clientId || '...';
    }
    const copyBtn = document.getElementById('copy-client-id-btn');
    if (copyBtn) {
        /** @type {HTMLElement} */(copyBtn).dataset.copy = clientId || '';
    }
}

// Initialization
async function init() {
    setLoading('Initializing App...');

    // Pre-fill inputs
    if (STATE.sheetName && sheetNameInput) {
        sheetNameInput.value = STATE.sheetName;
    }

    if (STATE.clientId) {
        log('Found saved Client ID.');
        clientIdInput.value = STATE.clientId;
        try {
            setLoading('Initializing Google Auth...');
            await auth.init(STATE.clientId, log);

            // Check for existing session
            setLoading('Restoring Session...');
            if (auth.restoreSession()) {
                log('Restored active session.', 'success');
                updateStatus('Connected', 'connected');
                updateClientIdDisplay(STATE.clientId);
                showSection(mainSection);

                setLoading('Syncing Data...');
                await syncData();
                hideLoading();
            } else {
                showSection(authSection);
                hideLoading();
            }
        } catch (error) {
            log('Failed to initialize Google Auth', 'error');
            showSection(configSection);
            hideLoading();
        }
    } else {
        showSection(configSection);
        hideLoading();
    }
}

/**
 * Inject dynamic origin into help text
 */
function setDynamicOrigin() {
    const origin = window.location.origin;
    const originEls = document.querySelectorAll('.dynamic-origin');
    originEls.forEach(el => el.textContent = origin);

    // Update data-copy attributes for origin buttons
    const copyBtns = document.querySelectorAll('.copy-btn[data-copy="origin"]');
    copyBtns.forEach(btn => {
        /** @type {HTMLElement} */(btn).dataset.copy = origin;
    });
}

// Event Listeners

// 1. Save Config
configForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const clientId = clientIdInput.value.trim();
    const sheetName = sheetNameInput.value.trim() || 'MyApp_DB_Sheet';

    if (clientId) {
        STATE.clientId = clientId;
        STATE.sheetName = sheetName;

        localStorage.setItem('google_client_id', clientId);
        localStorage.setItem('google_sheet_name', sheetName);

        log('Configuration saved.');
        await auth.init(STATE.clientId, log);
        showSection(authSection);
    }
});

// 2. Auth / Sign In
authBtn.addEventListener('click', async () => {
    try {
        setLoading('Authenticating...');
        updateStatus('Authenticating...', 'offline');
        await auth.login(); // This resolves when token is received

        updateStatus('Connected', 'connected');
        updateClientIdDisplay(STATE.clientId);
        showSection(mainSection);

        // Start Sync Process
        setLoading('Syncing Data...');
        await syncData();
        hideLoading();

    } catch (/** @type {any} */ error) {
        log(`Auth Failed: ${JSON.stringify(error)}`, 'error');
        updateStatus('Error', 'error');
        hideLoading();
    }
});

// 3. Sync Data (Find/Create Sheet + Read)
async function syncData() {
    try {
        updateStatus('Syncing...', 'connected');

        if (!STATE.spreadsheetId) {
            STATE.spreadsheetId = await auth.findOrCreateSheet(STATE.sheetName);
        }

        const value = await auth.readValue(STATE.spreadsheetId);
        STATE.currentValue = value;
        counterValueEl.textContent = STATE.currentValue.toString();

        updateStatus('Synced', 'connected');
        log(`Synced value: ${value}`, 'success');
    } catch (/** @type {any} */ error) {
        log(`Sync Error: ${error.message}`, 'error');
        updateStatus('Sync Error', 'error');
    }
}

// 4. Increment
incrementBtn.addEventListener('click', async () => {
    if (!STATE.spreadsheetId) return;

    const newValue = STATE.currentValue + 1;
    // Optimistic UI update
    counterValueEl.textContent = newValue.toString();
    STATE.currentValue = newValue;

    try {
        updateStatus('Saving...', 'connected');
        await auth.writeValue(STATE.spreadsheetId, newValue);
        updateStatus('Saved', 'connected');
    } catch (error) {
        log('Failed to save value', 'error');
        // Revert UI on error
        STATE.currentValue -= 1;
        counterValueEl.textContent = STATE.currentValue.toString();

        if (error && typeof error === 'object' && 'status' in error) {
            const status = /** @type {{status: number}} */ (error).status;
            if (status === 401 || status === 403) {
                auth.logout();
                showSection(authSection);
            }
        }
    }
});

// 5. Refresh
refreshBtn.addEventListener('click', syncData);

// 6. Reset
resetConfigBtn.addEventListener('click', () => {
    if (confirm('Are you sure you want to clear the Client ID?')) {
        localStorage.removeItem('google_client_id');
        localStorage.removeItem('google_sheet_name');
        auth.logout();
        window.location.reload();
    }
});

// 7. Sign Out (Reload to clear memory state)
signoutBtn.addEventListener('click', () => {
    auth.logout();
    window.location.reload();
});

// 8. Copy to Clipboard Utility
document.addEventListener('click', async (e) => {
    const target = /** @type {HTMLElement} */ (e.target);
    const btn = target.closest('.copy-btn');
    if (!btn) return;

    try {
        const text = /** @type {HTMLElement} */ (btn).dataset.copy;
        if (!text) return;

        await navigator.clipboard.writeText(text);

        // Visual Feedback
        const iconContainer = btn;
        const originalHtml = iconContainer.innerHTML;
        iconContainer.innerHTML = '✅'; // Checkmark Emoji
        iconContainer.classList.add('copied');

        setTimeout(() => {
            iconContainer.innerHTML = originalHtml;
            iconContainer.classList.remove('copied');
        }, 2000);

        log('Copied to clipboard', 'success');
    } catch (err) {
        log('Failed to copy', 'error');
    }
});

// Start
setDynamicOrigin();
init();
