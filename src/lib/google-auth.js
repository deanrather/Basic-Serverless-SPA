// @ts-check

/**
 * Google Auth Module
 * Handles Google Identity Services (GIS) and Google API Client (GAPI) interactions.
 */

/**
 * @typedef {Object} TokenResponse
 * @property {string} access_token
 * @property {string} [error]
 * @property {string} [scope]
 * @property {string} [token_type]
 * @property {number} [expires_in]
 */

/**
 * @typedef {Object} GoogleGlobal
 * @property {object} accounts
 * @property {object} accounts.oauth2
 * @property {function(object): any} accounts.oauth2.initTokenClient
 * @property {function(string, function():void): void} accounts.oauth2.revoke
 */

/**
 * @typedef {Object} GapiGlobal
 * @property {function(string, object): void} load
 * @property {object} client
 * @property {function(object): Promise<void>} client.init
 * @property {object} client.drive
 * @property {object} client.drive.files
 * @property {function(object): Promise<any>} client.drive.files.list
 * @property {object} client.sheets
 * @property {object} client.sheets.spreadsheets
 * @property {function(object): Promise<any>} client.sheets.spreadsheets.create
 * @property {object} client.sheets.spreadsheets.values
 * @property {function(object): Promise<any>} client.sheets.spreadsheets.values.get
 * @property {function(object): Promise<any>} client.sheets.spreadsheets.values.update
 * @property {function(object=): {access_token:string}} client.getToken
 * @property {function(object|null): void} client.setToken
 */

/**
 * @typedef {Object} AppWindow
 * @property {GoogleGlobal} [google]
 * @property {GapiGlobal} [gapi]
 */

export class GoogleAuth {
    constructor() {
        /** @type {any} */
        this.tokenClient = null;
        /** @type {string|null} */
        this.accessToken = null;
        this.isGapiInitialized = false;
        /** @type {function(string, ('info'|'success'|'error')=):void} */
        this.log = console.log;

        // Scopes required for the application
        // https://www.googleapis.com/auth/drive.file: Per-file access to files created or opened by the app.
        this.SCOPES = 'https://www.googleapis.com/auth/drive.file';
        this.DISCOVERY_DOCS = [
            'https://www.googleapis.com/discovery/v1/apis/drive/v3/rest',
            'https://sheets.googleapis.com/$discovery/rest?version=v4'
        ];
    }

    /**
     * Helper to safely access global objects
     * @returns {AppWindow & Window}
     */
    get globals() {
        // @ts-ignore - casting window to AppWindow
        return /** @type {AppWindow & Window} */ (window);
    }

    /**
     * Initialize the Google Clients (GIS and GAPI).
     * @param {string} clientId - The user's Google Client ID.
     * @param {function(string, ('info'|'success'|'error')=):void} logCallback - Callback to log messages to the UI.
     * @returns {Promise<void>}
     */
    async init(clientId, logCallback) {
        this.log = logCallback || console.log;

        // Wait for scripts to load
        await this.waitForScripts();
        this.log('Scripts loaded. Initializing clients...');

        const google = this.globals.google;
        const gapi = this.globals.gapi;

        if (!google || !gapi) {
            throw new Error('Google scripts not loaded');
        }

        // Initialize GIS Token Client
        this.tokenClient = google.accounts.oauth2.initTokenClient({
            client_id: clientId,
            scope: this.SCOPES,
            /** @param {TokenResponse} tokenResponse */
            callback: (tokenResponse) => {
                if (tokenResponse.error !== undefined) {
                    this.log(`Auth Error: ${tokenResponse.error}`, 'error');
                    throw new Error(tokenResponse.error);
                }
                this.accessToken = tokenResponse.access_token;
                this.log('Access Token received', 'success');
                // We don't trigger a callback here because we might be in the middle of a flow.
                // The caller of requestAccessToken will handle the continuation.
            },
        });

        // Initialize GAPI functionality
        await new Promise((resolve, reject) => {
            gapi.load('client', { callback: resolve, onerror: reject });
        });

        await gapi.client.init({
            discoveryDocs: this.DISCOVERY_DOCS,
        });

        this.isGapiInitialized = true;
        this.log('GAPI client initialized', 'success');
    }

    /**
     * Wait for the Google script tags to fully load.
     */
    waitForScripts() {
        return new Promise((resolve) => {
            const interval = setInterval(() => {
                const w = this.globals;
                if (typeof w.google !== 'undefined' && typeof w.gapi !== 'undefined') {
                    clearInterval(interval);
                    resolve(true);
                }
            }, 100);
        });
    }

    /**
     * Trigger the Google Sign-In flow.
     * @returns {Promise<string>} - Resolves with access token on success.
     */
    login() {
        return new Promise((resolve, reject) => {
            if (!this.tokenClient) {
                reject(new Error('Token Client not initialized'));
                return;
            }

            // Override the callback to resolve the promise
            this.tokenClient.callback = (/** @type {TokenResponse} */ resp) => {
                if (resp.error !== undefined) {
                    reject(new Error(resp.error));
                    return;
                }
                this.accessToken = resp.access_token;
                if (!this.accessToken) {
                    reject(new Error('No access token received'));
                    return;
                }
                this.saveSession(resp);
                resolve(this.accessToken);
            };

            // Request permission to access the user's data
            this.tokenClient.requestAccessToken({ prompt: 'consent' });
        });
    }

    /**
     * Save token to localStorage
     * @param {TokenResponse} tokenResponse 
     */
    saveSession(tokenResponse) {
        const expiresIn = tokenResponse.expires_in || 3599;
        const expirationTime = Date.now() + (expiresIn * 1000);

        localStorage.setItem('google_access_token', tokenResponse.access_token);
        localStorage.setItem('google_token_expiration', expirationTime.toString());
    }

    /**
     * Try to restore session from localStorage
     * @returns {boolean} True if valid session restored
     */
    restoreSession() {
        const token = localStorage.getItem('google_access_token');
        const expiration = localStorage.getItem('google_token_expiration');

        if (!token || !expiration) return false;

        const gapi = this.globals.gapi;

        if (Date.now() < parseInt(expiration, 10)) {
            this.accessToken = token;
            // Also need to set gapi token if we are using gapi.client
            // But we actually only set it when we make requests or simply relying on the fact 
            // that we don't strictly need to set it on gapi.client object explicitly for every call 
            // if we pass it in headers, BUT GAPI client typically holds it.
            // Let's set it on gapi client just in case.
            if (gapi && gapi.client) {
                gapi.client.setToken({ access_token: token });
            }
            return true;
        } else {
            this.log('Session expired', 'info');
            this.logout();
            return false;
        }
    }

    /**
     * Clear session
     */
    logout() {
        this.accessToken = null;
        localStorage.removeItem('google_access_token');
        localStorage.removeItem('google_token_expiration');

        const google = this.globals.google;
        const gapi = this.globals.gapi;

        if (google && google.accounts && google.accounts.oauth2 && this.accessToken) {
            google.accounts.oauth2.revoke(this.accessToken, () => { });
        }
        if (gapi && gapi.client) {
            gapi.client.setToken(null);
        }
    }

    /**
     * Find the database sheet or create it if it doesn't exist.
     * @param {string} fileName 
     * @returns {Promise<string>} - The Spreadsheet ID.
     */
    async findOrCreateSheet(fileName) {
        this.log(`Searching for "${fileName}"...`);
        const gapi = this.globals.gapi;
        if (!gapi) throw new Error('GAPI not loaded');

        // Ensure GAPI has the token
        if (!gapi.client.getToken() && this.accessToken) {
            gapi.client.setToken({ access_token: this.accessToken });
        }

        // 1. Search for the file
        const query = `name = '${fileName}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`;
        const response = await gapi.client.drive.files.list({
            q: query,
            fields: 'files(id, name)',
            spaces: 'drive',
        });

        const files = response.result.files;
        if (files && files.length > 0) {
            this.log(`Found existing sheet: ${files[0].id}`, 'success');
            return files[0].id;
        }

        // 2. Create if not found
        this.log('Sheet not found. Creating new sheet...');
        const createResponse = await gapi.client.sheets.spreadsheets.create({
            properties: {
                title: fileName,
            },
        });

        const newId = createResponse.result.spreadsheetId;
        this.log(`Created new sheet: ${newId}`, 'success');
        return newId;
    }

    /**
     * Read the value from cell A1.
     * @param {string} spreadsheetId 
     * @returns {Promise<number>}
     */
    async readValue(spreadsheetId) {
        try {
            const gapi = this.globals.gapi;
            if (!gapi) throw new Error('GAPI not loaded');

            // Ensure GAPI has the token
            if (!gapi.client.getToken() && this.accessToken) {
                gapi.client.setToken({ access_token: this.accessToken });
            }

            const response = await gapi.client.sheets.spreadsheets.values.get({
                spreadsheetId: spreadsheetId,
                range: 'Sheet1!A1',
            });

            const values = response.result.values;
            if (values && values.length > 0) {
                return parseInt(values[0][0], 10) || 0;
            }
            return 0;
        } catch (error) {
            const msg = error instanceof Error ? error.message : JSON.stringify(error);
            this.log(`Error reading value: ${msg}`, 'error');
            throw error;
        }
    }

    /**
     * Write a value to cell A1.
     * @param {string} spreadsheetId 
     * @param {number} value 
     */
    async writeValue(spreadsheetId, value) {
        try {
            const gapi = this.globals.gapi;
            if (!gapi) throw new Error('GAPI not loaded');

            // Ensure GAPI has the token
            if (!gapi.client.getToken() && this.accessToken) {
                gapi.client.setToken({ access_token: this.accessToken });
            }

            await gapi.client.sheets.spreadsheets.values.update({
                spreadsheetId: spreadsheetId,
                range: 'Sheet1!A1',
                valueInputOption: 'RAW',
                resource: {
                    values: [[value]],
                },
            });
            this.log(`Updated Sheet value to: ${value}`, 'success');
        } catch (error) {
            const msg = error instanceof Error ? error.message : JSON.stringify(error);
            this.log(`Error writing value: ${msg}`, 'error');
            throw error;
        }
    }
}
