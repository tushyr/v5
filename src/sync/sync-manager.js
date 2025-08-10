/**
 * Cross-Device Synchronization Manager
 * Handles data sync across multiple devices with offline support
 */

class SyncManager {
    constructor() {
        this.isOnline = navigator.onLine;
        this.syncQueue = [];
        this.lastSyncTime = localStorage.getItem('lastSyncTime') || 0;
        this.deviceId = this.getOrCreateDeviceId();
        this.syncInProgress = false;
        this.retryAttempts = 0;
        this.maxRetries = 3;
        
        // Supported cloud providers (FREE options first!)
        this.cloudProviders = {
            browserSync: new BrowserSyncProvider(),     // FREE - Enhanced browser sync
            localStorage: new LocalStorageProvider(),   // FREE - Local only
            githubGist: new GitHubGistProvider(),      // FREE - GitHub Gist storage
            firebase: new FirebaseProvider(),          // FREE - Firebase database
            googleDrive: new GoogleDriveProvider(),    // FREE tier available
            dropbox: new DropboxProvider(),            // FREE tier available
            icloud: new ICloudProvider()               // FREE tier available
        };
        
        this.currentProvider = localStorage.getItem('selectedCloudProvider') || 'browserSync';
        
        this.initializeSync();
    }

    /**
     * Initialize sync system
     */
    initializeSync() {
        // Listen for online/offline events
        window.addEventListener('online', () => {
            this.isOnline = true;
            this.processOfflineQueue();
            this.emit('connection-restored');
        });

        window.addEventListener('offline', () => {
            this.isOnline = false;
            this.emit('connection-lost');
        });

        // Auto-sync every 30 seconds when online
        setInterval(() => {
            if (this.isOnline && !this.syncInProgress) {
                this.sync();
            }
        }, 30000);

        // Listen for storage changes from other tabs
        window.addEventListener('storage', (e) => {
            if (e.key && e.key.startsWith('sync_')) {
                this.handleRemoteChange(e);
            }
        });

        // Initial sync
        if (this.isOnline) {
            setTimeout(() => this.sync(), 1000);
        }
    }

    /**
     * Get or create unique device ID
     */
    getOrCreateDeviceId() {
        let deviceId = localStorage.getItem('deviceId');
        if (!deviceId) {
            deviceId = 'device_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            localStorage.setItem('deviceId', deviceId);
        }
        return deviceId;
    }

    /**
     * Add item to sync queue
     */
    queueForSync(type, action, data, priority = 'normal') {
        const syncItem = {
            id: Date.now() + '_' + Math.random().toString(36).substr(2, 9),
            type, // 'memory', 'letter', 'settings'
            action, // 'create', 'update', 'delete'
            data,
            timestamp: Date.now(),
            deviceId: this.deviceId,
            priority, // 'high', 'normal', 'low'
            retries: 0
        };

        this.syncQueue.push(syncItem);
        this.saveSyncQueue();

        // Try immediate sync if online
        if (this.isOnline && !this.syncInProgress) {
            this.processOfflineQueue();
        }

        this.emit('item-queued', syncItem);
    }

    /**
     * Main sync function
     */
    async sync() {
        if (this.syncInProgress || !this.isOnline) return;

        this.syncInProgress = true;
        this.emit('sync-started');

        try {
            // Process outgoing changes first
            await this.processOfflineQueue();
            
            // Then pull remote changes
            await this.pullRemoteChanges();
            
            this.lastSyncTime = Date.now();
            localStorage.setItem('lastSyncTime', this.lastSyncTime);
            this.retryAttempts = 0;
            
            this.emit('sync-completed');
        } catch (error) {
            console.error('Sync failed:', error);
            this.retryAttempts++;
            
            if (this.retryAttempts < this.maxRetries) {
                setTimeout(() => this.sync(), 5000 * this.retryAttempts);
            }
            
            this.emit('sync-failed', error);
        } finally {
            this.syncInProgress = false;
        }
    }

    /**
     * Process offline queue
     */
    async processOfflineQueue() {
        if (!this.isOnline || this.syncQueue.length === 0) return;

        // Sort by priority and timestamp
        this.syncQueue.sort((a, b) => {
            const priorityOrder = { high: 3, normal: 2, low: 1 };
            const aPriority = priorityOrder[a.priority] || 2;
            const bPriority = priorityOrder[b.priority] || 2;
            
            if (aPriority !== bPriority) {
                return bPriority - aPriority;
            }
            return a.timestamp - b.timestamp;
        });

        const failedItems = [];

        for (const item of this.syncQueue) {
            try {
                await this.syncItem(item);
                this.emit('item-synced', item);
            } catch (error) {
                console.error(`Failed to sync item ${item.id}:`, error);
                item.retries++;
                
                if (item.retries < 3) {
                    failedItems.push(item);
                } else {
                    this.emit('item-sync-failed', item, error);
                }
            }
        }

        this.syncQueue = failedItems;
        this.saveSyncQueue();
    }

    /**
     * Sync individual item
     */
    async syncItem(item) {
        const provider = this.cloudProviders[this.currentProvider];
        
        switch (item.action) {
            case 'create':
            case 'update':
                await provider.saveData(item.type, item.data, item.deviceId);
                break;
            case 'delete':
                await provider.deleteData(item.type, item.data.id, item.deviceId);
                break;
        }
    }

    /**
     * Pull remote changes
     */
    async pullRemoteChanges() {
        const provider = this.cloudProviders[this.currentProvider];
        const remoteData = await provider.getAllData(this.lastSyncTime);

        for (const [type, items] of Object.entries(remoteData)) {
            await this.mergeRemoteData(type, items);
        }
    }

    /**
     * Merge remote data with local data
     */
    async mergeRemoteData(type, remoteItems) {
        const localData = this.getLocalData(type);
        const conflicts = [];

        for (const remoteItem of remoteItems) {
            const localItem = localData.find(item => item.id === remoteItem.id);

            if (!localItem) {
                // New item from remote
                this.saveLocalData(type, remoteItem);
                this.emit('remote-item-added', type, remoteItem);
            } else if (localItem.lastModified < remoteItem.lastModified) {
                // Remote is newer
                this.saveLocalData(type, remoteItem);
                this.emit('remote-item-updated', type, remoteItem);
            } else if (localItem.lastModified > remoteItem.lastModified) {
                // Local is newer - queue for upload
                this.queueForSync(type, 'update', localItem, 'high');
            } else if (localItem.deviceId !== remoteItem.deviceId) {
                // Conflict - same timestamp, different devices
                conflicts.push({
                    type,
                    local: localItem,
                    remote: remoteItem
                });
            }
        }

        if (conflicts.length > 0) {
            this.handleConflicts(conflicts);
        }
    }

    /**
     * Handle sync conflicts
     */
    handleConflicts(conflicts) {
        // For now, use "last writer wins" strategy
        // In the future, we could implement more sophisticated conflict resolution
        for (const conflict of conflicts) {
            // Keep the version from the device with the higher device ID (simple tie-breaker)
            const keepRemote = conflict.remote.deviceId > conflict.local.deviceId;
            
            if (keepRemote) {
                this.saveLocalData(conflict.type, conflict.remote);
                this.emit('conflict-resolved', conflict, 'remote');
            } else {
                this.queueForSync(conflict.type, 'update', conflict.local, 'high');
                this.emit('conflict-resolved', conflict, 'local');
            }
        }
    }

    /**
     * Get local data by type
     */
    getLocalData(type) {
        const data = localStorage.getItem(`app_${type}`);
        return data ? JSON.parse(data) : [];
    }

    /**
     * Save local data
     */
    saveLocalData(type, item) {
        const data = this.getLocalData(type);
        const existingIndex = data.findIndex(d => d.id === item.id);
        
        item.lastModified = Date.now();
        item.deviceId = this.deviceId;

        if (existingIndex >= 0) {
            data[existingIndex] = item;
        } else {
            data.push(item);
        }

        localStorage.setItem(`app_${type}`, JSON.stringify(data));
        this.emit('local-data-updated', type, item);
    }

    /**
     * Save sync queue to localStorage
     */
    saveSyncQueue() {
        localStorage.setItem('syncQueue', JSON.stringify(this.syncQueue));
    }

    /**
     * Load sync queue from localStorage
     */
    loadSyncQueue() {
        const queue = localStorage.getItem('syncQueue');
        this.syncQueue = queue ? JSON.parse(queue) : [];
    }

    /**
     * Change cloud provider
     */
    async setCloudProvider(providerName, credentials = null) {
        if (!this.cloudProviders[providerName]) {
            throw new Error(`Unknown cloud provider: ${providerName}`);
        }

        const provider = this.cloudProviders[providerName];
        
        if (credentials) {
            await provider.authenticate(credentials);
        }

        this.currentProvider = providerName;
        localStorage.setItem('selectedCloudProvider', providerName);

        // Trigger full sync with new provider
        if (this.isOnline) {
            this.sync();
        }

        this.emit('provider-changed', providerName);
    }

    /**
     * Get sync status
     */
    getSyncStatus() {
        return {
            isOnline: this.isOnline,
            syncInProgress: this.syncInProgress,
            queuedItems: this.syncQueue.length,
            lastSyncTime: this.lastSyncTime,
            currentProvider: this.currentProvider,
            deviceId: this.deviceId
        };
    }

    /**
     * Force full sync
     */
    async forcedSync() {
        this.lastSyncTime = 0;
        await this.sync();
    }

    /**
     * Clear all sync data (for debugging/reset)
     */
    clearSyncData() {
        this.syncQueue = [];
        localStorage.removeItem('syncQueue');
        localStorage.removeItem('lastSyncTime');
        this.lastSyncTime = 0;
        this.emit('sync-data-cleared');
    }

    /**
     * Event emitter functionality
     */
    emit(event, ...args) {
        if (window.app && window.app.eventManager) {
            window.app.eventManager.emit(`sync:${event}`, ...args);
        }
        
        // Also emit on window for easy listening
        window.dispatchEvent(new CustomEvent(`sync:${event}`, { detail: args }));
    }
}

// Initialize sync queue from localStorage
SyncManager.prototype.loadSyncQueue = function() {
    const queue = localStorage.getItem('syncQueue');
    this.syncQueue = queue ? JSON.parse(queue) : [];
};

export default SyncManager;
