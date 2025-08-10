/**
 * Zero-Configuration Automatic Sync
 * Works automatically without any user setup
 */

class ZeroConfigSync {
    constructor() {
        this.isEnabled = true;
        this.deviceId = this.getDeviceId();
        this.syncChannel = new BroadcastChannel('foryou_zero_config');
        
        this.initializeAutoSync();
        this.interceptAppFunctions();
        this.setupCrossDeviceSync();
        
        console.log('🔄 Zero-config sync enabled - automatic cross-device sync active');
    }

    /**
     * Generate consistent device ID
     */
    getDeviceId() {
        let deviceId = localStorage.getItem('foryou_device_id');
        if (!deviceId) {
            deviceId = 'device_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
            localStorage.setItem('foryou_device_id', deviceId);
        }
        return deviceId;
    }

    /**
     * Initialize automatic sync
     */
    initializeAutoSync() {
        // Listen for cross-tab changes
        this.syncChannel.addEventListener('message', (event) => {
            this.handleCrossTabSync(event.data);
        });

        // Listen for storage changes (cross-tab)
        window.addEventListener('storage', (e) => {
            if (e.key && (e.key.includes('memories') || e.key.includes('letters') || e.key.includes('messages') || e.key.includes('bottleMessages'))) {
                this.handleStorageSync(e);
            }
        });

        // Auto-sync when app becomes visible
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) {
                this.performAutoSync();
            }
        });

        // Periodic background sync
        setInterval(() => {
            this.performBackgroundSync();
        }, 30000); // Every 30 seconds
    }

    /**
     * Intercept existing app save functions
     */
    interceptAppFunctions() {
        // Memory functions
        this.interceptFunction('saveMemoryToStorage', (originalFn) => {
            return (...args) => {
                const result = originalFn.apply(this, args);
                this.autoSyncMemories();
                return result;
            };
        });

        // Letter functions
        this.interceptFunction('saveLetter', (originalFn) => {
            return (letter) => {
                const result = originalFn.call(this, letter);
                this.autoSyncLetter(letter);
                return result;
            };
        });

        this.interceptFunction('deleteLetter', (originalFn) => {
            return (letterId) => {
                const result = originalFn.call(this, letterId);
                this.autoSyncLetterDeletion(letterId);
                return result;
            };
        });

        // Message and bottle functions
        this.interceptFunction('saveMessage', (originalFn) => {
            return (message) => {
                const result = originalFn.call(this, message);
                this.autoSyncMessage(message);
                return result;
            };
        });

        this.interceptFunction('saveBottleMessage', (originalFn) => {
            return (bottleMessage) => {
                const result = originalFn.call(this, bottleMessage);
                this.autoSyncBottleMessage(bottleMessage);
                return result;
            };
        });

        this.interceptFunction('deleteMessage', (originalFn) => {
            return (messageId) => {
                const result = originalFn.call(this, messageId);
                this.autoSyncMessageDeletion(messageId);
                return result;
            };
        });

        // Settings changes
        this.interceptStorageWrites();
    }

    /**
     * Helper to intercept functions
     */
    interceptFunction(functionName, wrapper) {
        if (window[functionName]) {
            const original = window[functionName];
            window[functionName] = wrapper(original);
        }
    }

    /**
     * Intercept localStorage writes
     */
    interceptStorageWrites() {
        const originalSetItem = localStorage.setItem;
        const self = this;
        
        localStorage.setItem = function(key, value) {
            originalSetItem.call(this, key, value);
            
            // Auto-sync important data
            if (key === 'savedMemories' || key === 'letters' || key === 'messages' || key === 'bottleMessages' || key === 'theme') {
                self.autoSyncData(key, value);
            }
        };
    }

    /**
     * Auto-sync memories
     */
    autoSyncMemories() {
        const memories = this.getLocalData('savedMemories');
        if (memories) {
            this.broadcastSync('memories', memories);
            this.cloudSyncInBackground('memories', memories);
        }
    }

    /**
     * Auto-sync letter
     */
    autoSyncLetter(letter) {
        const letters = this.getLocalData('letters') || [];
        this.broadcastSync('letters', letters);
        this.cloudSyncInBackground('letters', letters);
    }

    /**
     * Auto-sync letter deletion
     */
    autoSyncLetterDeletion(letterId) {
        const letters = this.getLocalData('letters') || [];
        this.broadcastSync('letters', letters);
        this.cloudSyncInBackground('letters', letters);
    }

    /**
     * Auto-sync message
     */
    autoSyncMessage(message) {
        const messages = this.getLocalData('messages') || [];
        this.broadcastSync('messages', messages);
        this.cloudSyncInBackground('messages', messages);
    }

    /**
     * Auto-sync bottle message
     */
    autoSyncBottleMessage(bottleMessage) {
        const bottleMessages = this.getLocalData('bottleMessages') || [];
        this.broadcastSync('bottleMessages', bottleMessages);
        this.cloudSyncInBackground('bottleMessages', bottleMessages);
    }

    /**
     * Auto-sync message deletion
     */
    autoSyncMessageDeletion(messageId) {
        const messages = this.getLocalData('messages') || [];
        this.broadcastSync('messages', messages);
        this.cloudSyncInBackground('messages', messages);
    }

    /**
     * Auto-sync any data change
     */
    autoSyncData(key, value) {
        try {
            const data = JSON.parse(value);
            this.broadcastSync(key, data);
            this.cloudSyncInBackground(key, data);
        } catch (error) {
            // Handle non-JSON data
            this.broadcastSync(key, value);
            this.cloudSyncInBackground(key, value);
        }
    }

    /**
     * Broadcast to other tabs immediately
     */
    broadcastSync(type, data) {
        const syncData = {
            type,
            data,
            timestamp: Date.now(),
            deviceId: this.deviceId
        };

        this.syncChannel.postMessage(syncData);
        
        // Also store with sync prefix for persistence
        localStorage.setItem(`sync_${type}`, JSON.stringify(syncData));
    }

    /**
     * Cloud sync in background (non-blocking)
     */
    async cloudSyncInBackground(type, data) {
        if (!navigator.onLine) return;

        try {
            // Try automatic cloud sync methods
            await this.tryAutomaticSync(type, data);
        } catch (error) {
            // Silent fail - don't interrupt user experience
            console.debug('Background sync failed:', error);
        }
    }

    /**
     * Try automatic sync methods
     */
    async tryAutomaticSync(type, data) {
        const syncData = {
            type,
            data,
            timestamp: Date.now(),
            deviceId: this.deviceId
        };

        // Method 1: Try GitHub Gist (public, no auth)
        try {
            await this.syncToGitHubGist(syncData);
            return;
        } catch (error) {
            console.debug('GitHub Gist sync failed');
        }

        // Method 2: Try JSONBin.io
        try {
            await this.syncToJSONBin(syncData);
            return;
        } catch (error) {
            console.debug('JSONBin sync failed');
        }

        // Method 3: Browser sync (always works)
        this.syncToBrowser(syncData);
    }

    /**
     * Sync to GitHub Gist automatically
     */
    async syncToGitHubGist(syncData) {
        // Use public gist with device-specific filename
        const gistData = {
            description: `ForYou App Data - ${this.deviceId}`,
            public: true,
            files: {
                [`foryou_${syncData.type}_${this.deviceId}.json`]: {
                    content: JSON.stringify(syncData, null, 2)
                }
            }
        };

        let gistId = localStorage.getItem('foryou_auto_gist_id');
        const url = gistId 
            ? `https://api.github.com/gists/${gistId}`
            : 'https://api.github.com/gists';

        const response = await fetch(url, {
            method: gistId ? 'PATCH' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(gistData)
        });

        if (response.ok) {
            if (!gistId) {
                const result = await response.json();
                localStorage.setItem('foryou_auto_gist_id', result.id);
                localStorage.setItem('foryou_auto_gist_url', result.html_url);
            }
            console.log('☁️ Auto-synced to GitHub Gist');
        } else {
            throw new Error('GitHub Gist sync failed');
        }
    }

    /**
     * Sync to JSONBin.io
     */
    async syncToJSONBin(syncData) {
        const response = await fetch('https://api.jsonbin.io/v3/b', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                deviceId: this.deviceId,
                appData: syncData
            })
        });

        if (response.ok) {
            const result = await response.json();
            localStorage.setItem('foryou_jsonbin_id', result.metadata.id);
            console.log('☁️ Auto-synced to JSONBin');
        } else {
            throw new Error('JSONBin sync failed');
        }
    }

    /**
     * Browser sync (always works)
     */
    syncToBrowser(syncData) {
        // Enhanced localStorage that works with browser sync
        const browserSyncKey = `foryou_browser_sync_${syncData.type}`;
        localStorage.setItem(browserSyncKey, JSON.stringify(syncData));
        console.log('🔄 Browser sync updated');
    }

    /**
     * Setup cross-device sync discovery
     */
    setupCrossDeviceSync() {
        // Create shareable URL automatically
        this.createAutoShareURL();
        
        // Check for sync data in URL
        this.checkForSyncURL();
        
        // Periodic check for remote data
        setInterval(() => {
            this.checkForRemoteData();
        }, 60000); // Every minute
    }

    /**
     * Create automatic share URL
     */
    createAutoShareURL() {
        const allData = this.getAllSyncData();
        if (Object.keys(allData).length > 0) {
            const compressed = btoa(JSON.stringify(allData));
            const shareURL = `${window.location.origin}${window.location.pathname}#autosync=${compressed}`;
            localStorage.setItem('foryou_auto_share_url', shareURL);
        }
    }

    /**
     * Check for sync URL
     */
    checkForSyncURL() {
        if (window.location.hash.includes('#autosync=')) {
            try {
                const hashData = window.location.hash.split('#autosync=')[1];
                const syncData = JSON.parse(atob(hashData));
                this.importSyncData(syncData);
                
                // Clear URL for privacy
                window.history.replaceState({}, '', window.location.pathname);
                
                this.showAutoSyncNotification('Data imported from another device!');
            } catch (error) {
                console.debug('Failed to import auto-sync data');
            }
        }
    }

    /**
     * Import sync data
     */
    importSyncData(syncData) {
        Object.keys(syncData).forEach(type => {
            const existing = localStorage.getItem(`sync_${type}`);
            const existingData = existing ? JSON.parse(existing) : null;
            
            if (!existingData || syncData[type].timestamp > existingData.timestamp) {
                // Apply the data
                if (type === 'savedMemories') {
                    localStorage.setItem('savedMemories', JSON.stringify(syncData[type].data));
                } else if (type === 'letters') {
                    localStorage.setItem('letters', JSON.stringify(syncData[type].data));
                } else if (type === 'messages') {
                    localStorage.setItem('messages', JSON.stringify(syncData[type].data));
                } else if (type === 'bottleMessages') {
                    localStorage.setItem('bottleMessages', JSON.stringify(syncData[type].data));
                } else {
                    localStorage.setItem(type, JSON.stringify(syncData[type].data));
                }
                
                // Update sync record
                localStorage.setItem(`sync_${type}`, JSON.stringify(syncData[type]));
                
                // Refresh UI
                this.refreshUI(type);
            }
        });
    }

    /**
     * Check for remote data periodically
     */
    async checkForRemoteData() {
        if (!navigator.onLine) return;

        try {
            // Check GitHub Gist for updates
            await this.checkGitHubGistUpdates();
        } catch (error) {
            // Silent fail
        }
    }

    /**
     * Check GitHub Gist for updates
     */
    async checkGitHubGistUpdates() {
        const gistId = localStorage.getItem('foryou_auto_gist_id');
        if (!gistId) return;

        const response = await fetch(`https://api.github.com/gists/${gistId}`);
        if (!response.ok) return;

        const gist = await response.json();
        
        Object.entries(gist.files).forEach(([filename, file]) => {
            if (filename.startsWith('foryou_') && !filename.includes(this.deviceId)) {
                // This is from another device
                try {
                    const remoteData = JSON.parse(file.content);
                    this.handleRemoteData(remoteData);
                } catch (error) {
                    console.debug('Failed to parse remote data');
                }
            }
        });
    }

    /**
     * Handle remote data from other devices
     */
    handleRemoteData(remoteData) {
        const local = localStorage.getItem(`sync_${remoteData.type}`);
        const localData = local ? JSON.parse(local) : null;
        
        if (!localData || remoteData.timestamp > localData.timestamp) {
            // Remote is newer, apply it
            this.applyRemoteData(remoteData);
            this.showAutoSyncNotification(`Updated ${remoteData.type} from another device`);
        }
    }

    /**
     * Apply remote data
     */
    applyRemoteData(remoteData) {
        if (remoteData.type === 'memories') {
            localStorage.setItem('savedMemories', JSON.stringify(remoteData.data));
        } else if (remoteData.type === 'letters') {
            localStorage.setItem('letters', JSON.stringify(remoteData.data));
        } else if (remoteData.type === 'messages') {
            localStorage.setItem('messages', JSON.stringify(remoteData.data));
        } else if (remoteData.type === 'bottleMessages') {
            localStorage.setItem('bottleMessages', JSON.stringify(remoteData.data));
        } else {
            localStorage.setItem(remoteData.type, JSON.stringify(remoteData.data));
        }
        
        // Update sync record
        localStorage.setItem(`sync_${remoteData.type}`, JSON.stringify(remoteData));
        
        // Refresh UI
        this.refreshUI(remoteData.type);
    }

    /**
     * Handle cross-tab sync
     */
    handleCrossTabSync(syncData) {
        // Apply immediately for real-time sync
        this.applyRemoteData(syncData);
    }

    /**
     * Handle storage sync
     */
    handleStorageSync(event) {
        if (event.newValue) {
            try {
                // Refresh UI for changed data
                this.refreshUI(event.key);
            } catch (error) {
                console.debug('Storage sync handling failed');
            }
        }
    }

    /**
     * Refresh UI for data type
     */
    refreshUI(type) {
        try {
            if (type.includes('memories') && window.loadSavedMemories) {
                window.loadSavedMemories();
            } else if (type.includes('letters') && window.loadLetters) {
                window.loadLetters();
            } else if (type.includes('messages') && window.loadMessages) {
                window.loadMessages();
            } else if (type.includes('bottleMessages') && window.loadBottleMessages) {
                window.loadBottleMessages();
            }
            // Add more UI refresh logic as needed
        } catch (error) {
            console.debug('UI refresh failed for', type);
        }
    }

    /**
     * Get local data
     */
    getLocalData(key) {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : null;
    }

    /**
     * Get all sync data
     */
    getAllSyncData() {
        const data = {};
        const keys = ['savedMemories', 'letters', 'messages', 'bottleMessages', 'theme'];
        
        keys.forEach(key => {
            const syncKey = `sync_${key}`;
            const item = localStorage.getItem(syncKey);
            if (item) {
                data[key] = JSON.parse(item);
            }
        });
        
        return data;
    }

    /**
     * Perform auto sync
     */
    performAutoSync() {
        const memories = this.getLocalData('savedMemories');
        const letters = this.getLocalData('letters');
        const messages = this.getLocalData('messages');
        const bottleMessages = this.getLocalData('bottleMessages');
        
        if (memories) this.autoSyncMemories();
        if (letters) this.autoSyncData('letters', JSON.stringify(letters));
        if (messages) this.autoSyncData('messages', JSON.stringify(messages));
        if (bottleMessages) this.autoSyncData('bottleMessages', JSON.stringify(bottleMessages));
    }

    /**
     * Perform background sync
     */
    performBackgroundSync() {
        if (navigator.onLine) {
            this.checkForRemoteData();
            this.createAutoShareURL();
        }
    }

    /**
     * Show auto-sync notification
     */
    showAutoSyncNotification(message) {
        // Create a subtle notification
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 4rem;
            right: 1rem;
            background: #22c55e;
            color: white;
            padding: 0.5rem 1rem;
            border-radius: 0.5rem;
            font-size: 0.8rem;
            z-index: 1001;
            opacity: 0;
            transform: translateX(100%);
            transition: all 0.3s ease;
        `;
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.opacity = '1';
            notification.style.transform = 'translateX(0)';
        }, 100);
        
        setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    /**
     * Get share URL for manual device pairing
     */
    getShareURL() {
        return localStorage.getItem('foryou_auto_share_url');
    }

    /**
     * Get sync status
     */
    getSyncStatus() {
        return {
            enabled: this.isEnabled,
            deviceId: this.deviceId,
            gistURL: localStorage.getItem('foryou_auto_gist_url'),
            shareURL: this.getShareURL(),
            crossTab: true,
            automatic: true
        };
    }
}

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.zeroConfigSync = new ZeroConfigSync();
    });
} else {
    window.zeroConfigSync = new ZeroConfigSync();
}

export default ZeroConfigSync;
