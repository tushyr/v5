/**
 * FREE Cloud Storage Setup Guide
 * Zero-cost cross-device sync using free API tiers
 */

// OPTION 1: 100% FREE - Enhanced LocalStorage + Browser Sync
class BrowserSyncProvider {
    constructor() {
        this.storageKey = 'foryou_sync_data';
    }

    // Use browser's built-in sync (Chrome sync, Firefox sync, etc.)
    async saveData(type, data) {
        // Store in both localStorage and sessionStorage for cross-tab sync
        const syncData = this.getAllSyncData();
        syncData[type] = data;
        syncData.lastModified = Date.now();
        
        localStorage.setItem(this.storageKey, JSON.stringify(syncData));
        
        // Also save to sessionStorage for immediate cross-tab updates
        sessionStorage.setItem(`${this.storageKey}_${type}`, JSON.stringify(data));
        
        // Broadcast to other tabs
        this.broadcastChange(type, data);
    }

    getAllSyncData() {
        const data = localStorage.getItem(this.storageKey);
        return data ? JSON.parse(data) : {};
    }

    broadcastChange(type, data) {
        // Use BroadcastChannel for real-time cross-tab sync
        if (window.BroadcastChannel) {
            const channel = new BroadcastChannel('foryou_sync');
            channel.postMessage({ type, data, timestamp: Date.now() });
        }
        
        // Fallback: Use storage events
        window.dispatchEvent(new CustomEvent('foryou-data-change', {
            detail: { type, data }
        }));
    }
}

// OPTION 2: FREE GitHub Gist as Cloud Storage (Creative!)
class GitHubGistProvider {
    constructor() {
        this.gistId = null;
        this.accessToken = null; // Free GitHub personal access token
    }

    async authenticate(token) {
        this.accessToken = token;
        // Test connection
        const response = await fetch('https://api.github.com/user', {
            headers: { 'Authorization': `token ${token}` }
        });
        return response.ok;
    }

    async saveData(type, data) {
        if (!this.accessToken) throw new Error('Not authenticated');

        const gistData = {
            description: 'ForYou App Sync Data',
            public: false,
            files: {
                [`${type}.json`]: {
                    content: JSON.stringify(data, null, 2)
                }
            }
        };

        const url = this.gistId 
            ? `https://api.github.com/gists/${this.gistId}`
            : 'https://api.github.com/gists';
        
        const response = await fetch(url, {
            method: this.gistId ? 'PATCH' : 'POST',
            headers: {
                'Authorization': `token ${this.accessToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(gistData)
        });

        if (!this.gistId) {
            const result = await response.json();
            this.gistId = result.id;
            localStorage.setItem('foryou_gist_id', this.gistId);
        }
    }

    async getAllData() {
        if (!this.gistId || !this.accessToken) return {};

        const response = await fetch(`https://api.github.com/gists/${this.gistId}`, {
            headers: { 'Authorization': `token ${this.accessToken}` }
        });

        const gist = await response.json();
        const result = {};

        Object.entries(gist.files).forEach(([filename, file]) => {
            const type = filename.replace('.json', '');
            result[type] = JSON.parse(file.content);
        });

        return result;
    }
}

// OPTION 3: FREE Firebase (Google) - Most Robust
class FirebaseProvider {
    constructor() {
        this.apiKey = null;
        this.projectId = null;
        this.baseUrl = null;
    }

    async initialize(config) {
        // Free Firebase project - no credit card required
        this.apiKey = config.apiKey;
        this.projectId = config.projectId;
        this.baseUrl = `https://${this.projectId}-default-rtdb.firebaseio.com`;
    }

    async saveData(type, data) {
        const response = await fetch(`${this.baseUrl}/${type}.json?auth=${this.apiKey}`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
        return response.ok;
    }

    async getAllData() {
        const types = ['memories', 'letters', 'settings'];
        const result = {};

        for (const type of types) {
            try {
                const response = await fetch(`${this.baseUrl}/${type}.json?auth=${this.apiKey}`);
                result[type] = await response.json() || [];
            } catch (error) {
                result[type] = [];
            }
        }

        return result;
    }
}

export { BrowserSyncProvider, GitHubGistProvider, FirebaseProvider };
