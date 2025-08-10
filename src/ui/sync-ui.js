/**
 * Sync UI Components and Indicators
 * Visual feedback for synchronization status
 */

class SyncUI {
    constructor(syncManager) {
        this.syncManager = syncManager;
        this.statusIndicator = null;
        this.settingsModal = null;
        this.conflictModal = null;
        
        this.createStatusIndicator();
        this.createSyncSettings();
        this.setupEventListeners();
    }

    /**
     * Create sync status indicator
     */
    createStatusIndicator() {
        // Create status indicator container
        this.statusIndicator = document.createElement('div');
        this.statusIndicator.id = 'sync-status-indicator';
        this.statusIndicator.className = 'sync-status-indicator';
        
        this.statusIndicator.innerHTML = `
            <div class="sync-icon">
                <svg class="sync-spinner" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path d="M21 12a9 9 0 11-6.219-8.56"/>
                </svg>
                <svg class="sync-check" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <polyline points="20 6 9 17 4 12"/>
                </svg>
                <svg class="sync-error" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="15" y1="9" x2="9" y2="15"/>
                    <line x1="9" y1="9" x2="15" y2="15"/>
                </svg>
                <svg class="sync-offline" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path d="M23 9l-7 7-7-7"/>
                    <path d="M16 16v6H8v-6"/>
                    <path d="M2 2l20 20"/>
                </svg>
            </div>
            <div class="sync-text">
                <span class="sync-status-text">Synced</span>
                <span class="sync-queue-count" style="display: none;"></span>
            </div>
            <div class="sync-progress-bar">
                <div class="sync-progress-fill"></div>
            </div>
        `;

        // Add click handler to show sync details
        this.statusIndicator.addEventListener('click', () => {
            this.showSyncDetails();
        });

        // Add to page
        document.body.appendChild(this.statusIndicator);
        
        // Initial status update
        this.updateStatus();
    }

    /**
     * Create sync settings modal
     */
    createSyncSettings() {
        this.settingsModal = document.createElement('div');
        this.settingsModal.id = 'sync-settings-modal';
        this.settingsModal.className = 'modal sync-settings-modal';
        this.settingsModal.style.display = 'none';
        
        this.settingsModal.innerHTML = `
            <div class="modal-content sync-settings-content">
                <div class="modal-header">
                    <h2>Sync Settings</h2>
                    <button class="close-modal" onclick="this.closest('.modal').style.display='none'">&times;</button>
                </div>
                
                <div class="modal-body">
                    <div class="sync-status-section">
                        <h3>Current Status</h3>
                        <div class="sync-status-grid">
                            <div class="status-item">
                                <label>Connection:</label>
                                <span id="connection-status">Online</span>
                            </div>
                            <div class="status-item">
                                <label>Last Sync:</label>
                                <span id="last-sync-time">Never</span>
                            </div>
                            <div class="status-item">
                                <label>Queued Items:</label>
                                <span id="queued-items-count">0</span>
                            </div>
                            <div class="status-item">
                                <label>Device ID:</label>
                                <span id="device-id" class="device-id"></span>
                            </div>
                        </div>
                    </div>

                    <div class="cloud-provider-section">
                        <h3>Cloud Storage Provider</h3>
                        <div class="provider-options">
                            <div class="provider-section">
                                <h4>🆓 Completely FREE Options</h4>
                                
                                <label class="provider-option recommended">
                                    <input type="radio" name="cloud-provider" value="browserSync" checked>
                                    <div class="provider-info">
                                        <strong>Browser Sync</strong>
                                        <span>🌟 Enhanced cross-device sync via browser (Chrome/Firefox/Safari sync)</span>
                                        <span class="provider-badge free">FREE Forever</span>
                                    </div>
                                </label>
                                
                                <label class="provider-option">
                                    <input type="radio" name="cloud-provider" value="localStorage">
                                    <div class="provider-info">
                                        <strong>Local Storage</strong>
                                        <span>Store data locally (same device only)</span>
                                        <span class="provider-badge free">FREE Forever</span>
                                    </div>
                                </label>
                                
                                <label class="provider-option">
                                    <input type="radio" name="cloud-provider" value="githubGist">
                                    <div class="provider-info">
                                        <strong>GitHub Gist</strong>
                                        <span>💾 Store in private GitHub Gist (creative solution!)</span>
                                        <span class="provider-badge free">FREE Forever</span>
                                    </div>
                                    <button class="auth-button" data-provider="githubGist">Connect</button>
                                </label>
                                
                                <label class="provider-option">
                                    <input type="radio" name="cloud-provider" value="firebase">
                                    <div class="provider-info">
                                        <strong>Firebase</strong>
                                        <span>🔥 Real-time sync with Google Firebase</span>
                                        <span class="provider-badge free">FREE Tier</span>
                                    </div>
                                    <button class="auth-button" data-provider="firebase">Connect</button>
                                </label>
                            </div>

                            <div class="provider-section">
                                <h4>☁️ Other Cloud Options</h4>
                                
                                <label class="provider-option">
                                    <input type="radio" name="cloud-provider" value="googleDrive">
                                    <div class="provider-info">
                                        <strong>Google Drive</strong>
                                        <span>Sync via Google Drive</span>
                                        <span class="provider-badge free">FREE Tier</span>
                                    </div>
                                    <button class="auth-button" data-provider="googleDrive">Connect</button>
                                </label>
                                
                                <label class="provider-option">
                                    <input type="radio" name="cloud-provider" value="dropbox">
                                    <div class="provider-info">
                                        <strong>Dropbox</strong>
                                        <span>Sync via Dropbox</span>
                                        <span class="provider-badge free">FREE Tier</span>
                                    </div>
                                    <button class="auth-button" data-provider="dropbox">Connect</button>
                                </label>
                                
                                <label class="provider-option">
                                    <input type="radio" name="cloud-provider" value="icloud">
                                    <div class="provider-info">
                                        <strong>iCloud</strong>
                                        <span>Sync via iCloud (Safari only)</span>
                                        <span class="provider-badge free">FREE Tier</span>
                                    </div>
                                    <button class="auth-button" data-provider="icloud">Connect</button>
                                </label>
                            </div>
                        </div>
                    </div>

                    <div class="sync-actions-section">
                        <h3>Sync Actions</h3>
                        <div class="action-buttons">
                            <button id="force-sync-btn" class="primary-button">Force Sync Now</button>
                            <button id="clear-queue-btn" class="secondary-button">Clear Queue</button>
                            <button id="reset-sync-btn" class="danger-button">Reset All Sync Data</button>
                        </div>
                    </div>

                    <div class="sync-log-section">
                        <h3>Recent Activity</h3>
                        <div id="sync-log" class="sync-log">
                            <div class="log-entry">
                                <span class="log-time">Ready to sync</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(this.settingsModal);
        this.setupSettingsEventListeners();
    }

    /**
     * Setup event listeners for sync events
     */
    setupEventListeners() {
        // Listen for sync events
        window.addEventListener('sync:sync-started', () => {
            this.updateStatus('syncing');
            this.addLogEntry('Sync started');
        });

        window.addEventListener('sync:sync-completed', () => {
            this.updateStatus('synced');
            this.addLogEntry('Sync completed successfully');
        });

        window.addEventListener('sync:sync-failed', (e) => {
            this.updateStatus('error');
            this.addLogEntry(`Sync failed: ${e.detail[0]?.message || 'Unknown error'}`);
        });

        window.addEventListener('sync:connection-lost', () => {
            this.updateStatus('offline');
            this.addLogEntry('Connection lost - working offline');
        });

        window.addEventListener('sync:connection-restored', () => {
            this.updateStatus('online');
            this.addLogEntry('Connection restored');
        });

        window.addEventListener('sync:item-queued', (e) => {
            this.updateQueueCount();
            this.addLogEntry(`Queued ${e.detail[0]?.type} for sync`);
        });

        window.addEventListener('sync:item-synced', (e) => {
            this.updateQueueCount();
            this.addLogEntry(`Synced ${e.detail[0]?.type}`);
        });

        window.addEventListener('sync:conflict-resolved', (e) => {
            const [conflict, resolution] = e.detail;
            this.addLogEntry(`Conflict resolved: kept ${resolution} version of ${conflict.type}`);
        });
    }

    /**
     * Setup settings modal event listeners
     */
    setupSettingsEventListeners() {
        // Provider selection
        const providerInputs = this.settingsModal.querySelectorAll('input[name="cloud-provider"]');
        providerInputs.forEach(input => {
            input.addEventListener('change', (e) => {
                if (e.target.checked) {
                    this.changeProvider(e.target.value);
                }
            });
        });

        // Auth buttons
        const authButtons = this.settingsModal.querySelectorAll('.auth-button');
        authButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                e.preventDefault();
                this.authenticateProvider(e.target.dataset.provider);
            });
        });

        // Action buttons
        document.getElementById('force-sync-btn')?.addEventListener('click', () => {
            this.forcedSync();
        });

        document.getElementById('clear-queue-btn')?.addEventListener('click', () => {
            this.clearQueue();
        });

        document.getElementById('reset-sync-btn')?.addEventListener('click', () => {
            this.resetSyncData();
        });
    }

    /**
     * Update sync status indicator
     */
    updateStatus(status = null) {
        if (!this.statusIndicator) return;

        const syncStatus = status || this.getSyncStatus();
        const statusText = this.statusIndicator.querySelector('.sync-status-text');
        const indicator = this.statusIndicator;

        // Remove all status classes
        indicator.classList.remove('syncing', 'synced', 'error', 'offline', 'online');
        
        // Add current status class
        indicator.classList.add(syncStatus);

        // Update text
        switch (syncStatus) {
            case 'syncing':
                statusText.textContent = 'Syncing...';
                break;
            case 'synced':
                statusText.textContent = 'Synced';
                break;
            case 'error':
                statusText.textContent = 'Sync Error';
                break;
            case 'offline':
                statusText.textContent = 'Offline';
                break;
            default:
                statusText.textContent = 'Ready';
        }

        this.updateQueueCount();
    }

    /**
     * Update queue count display
     */
    updateQueueCount() {
        const queueCount = this.syncManager.getSyncStatus().queuedItems;
        const queueElement = this.statusIndicator?.querySelector('.sync-queue-count');
        
        if (queueElement) {
            if (queueCount > 0) {
                queueElement.textContent = `${queueCount} pending`;
                queueElement.style.display = 'block';
            } else {
                queueElement.style.display = 'none';
            }
        }
    }

    /**
     * Get current sync status
     */
    getSyncStatus() {
        const status = this.syncManager.getSyncStatus();
        
        if (!status.isOnline) return 'offline';
        if (status.syncInProgress) return 'syncing';
        if (status.queuedItems > 0) return 'pending';
        return 'synced';
    }

    /**
     * Show sync details modal
     */
    showSyncDetails() {
        this.updateSyncDetails();
        this.settingsModal.style.display = 'block';
    }

    /**
     * Update sync details in modal
     */
    updateSyncDetails() {
        const status = this.syncManager.getSyncStatus();
        
        // Update status information
        document.getElementById('connection-status').textContent = status.isOnline ? 'Online' : 'Offline';
        document.getElementById('last-sync-time').textContent = status.lastSyncTime ? 
            new Date(status.lastSyncTime).toLocaleString() : 'Never';
        document.getElementById('queued-items-count').textContent = status.queuedItems;
        document.getElementById('device-id').textContent = status.deviceId;

        // Update selected provider
        const providerInput = this.settingsModal.querySelector(`input[value="${status.currentProvider}"]`);
        if (providerInput) {
            providerInput.checked = true;
        }
    }

    /**
     * Add entry to sync log
     */
    addLogEntry(message) {
        const logContainer = document.getElementById('sync-log');
        if (!logContainer) return;

        const logEntry = document.createElement('div');
        logEntry.className = 'log-entry';
        logEntry.innerHTML = `
            <span class="log-time">${new Date().toLocaleTimeString()}</span>
            <span class="log-message">${message}</span>
        `;

        logContainer.insertBefore(logEntry, logContainer.firstChild);

        // Keep only last 20 entries
        const entries = logContainer.querySelectorAll('.log-entry');
        if (entries.length > 20) {
            entries[entries.length - 1].remove();
        }
    }

    /**
     * Change cloud provider
     */
    async changeProvider(providerName) {
        try {
            if (providerName !== 'localStorage') {
                this.addLogEntry(`Switching to ${providerName}...`);
                // Note: Authentication will be handled separately
            }
            
            await this.syncManager.setCloudProvider(providerName);
            this.addLogEntry(`Switched to ${providerName}`);
            this.updateStatus();
        } catch (error) {
            this.addLogEntry(`Failed to switch provider: ${error.message}`);
            console.error('Provider change failed:', error);
        }
    }

    /**
     * Authenticate with cloud provider
     */
    async authenticateProvider(providerName) {
        this.addLogEntry(`Authenticating with ${providerName}...`);
        
        try {
            let credentials = null;
            
            switch (providerName) {
                case 'googleDrive':
                    credentials = await this.authenticateGoogleDrive();
                    break;
                case 'dropbox':
                    credentials = await this.authenticateDropbox();
                    break;
                case 'icloud':
                    credentials = await this.authenticateICloud();
                    break;
            }

            if (credentials) {
                await this.syncManager.setCloudProvider(providerName, credentials);
                this.addLogEntry(`Successfully authenticated with ${providerName}`);
                
                // Update UI to show connected state
                const authButton = this.settingsModal.querySelector(`[data-provider="${providerName}"]`);
                if (authButton) {
                    authButton.textContent = 'Connected';
                    authButton.classList.add('connected');
                }
            }
        } catch (error) {
            this.addLogEntry(`Authentication failed: ${error.message}`);
            console.error('Authentication failed:', error);
        }
    }

    /**
     * Google Drive authentication
     */
    async authenticateGoogleDrive() {
        // This would typically use Google's OAuth2 flow
        // For demo purposes, we'll show how it would work
        return new Promise((resolve, reject) => {
            // In a real implementation, you'd use gapi.auth2
            alert('Google Drive authentication would open OAuth2 flow here. For demo, using mock credentials.');
            resolve({ accessToken: 'mock_google_token' });
        });
    }

    /**
     * Dropbox authentication
     */
    async authenticateDropbox() {
        return new Promise((resolve, reject) => {
            alert('Dropbox authentication would open OAuth2 flow here. For demo, using mock credentials.');
            resolve({ accessToken: 'mock_dropbox_token' });
        });
    }

    /**
     * iCloud authentication
     */
    async authenticateICloud() {
        return new Promise((resolve, reject) => {
            alert('iCloud authentication requires CloudKit JS setup. For demo, using mock credentials.');
            resolve({ apiToken: 'mock_icloud_token' });
        });
    }

    /**
     * Force sync now
     */
    async forcedSync() {
        this.addLogEntry('Forcing sync...');
        await this.syncManager.forcedSync();
    }

    /**
     * Clear sync queue
     */
    clearQueue() {
        this.syncManager.syncQueue = [];
        this.syncManager.saveSyncQueue();
        this.addLogEntry('Sync queue cleared');
        this.updateQueueCount();
    }

    /**
     * Reset all sync data
     */
    resetSyncData() {
        if (confirm('Are you sure you want to reset all sync data? This cannot be undone.')) {
            this.syncManager.clearSyncData();
            this.addLogEntry('All sync data reset');
            this.updateStatus();
        }
    }

    /**
     * Show sync progress
     */
    showProgress(progress) {
        const progressBar = this.statusIndicator?.querySelector('.sync-progress-fill');
        if (progressBar) {
            progressBar.style.width = `${progress}%`;
        }
    }

    /**
     * Hide sync progress
     */
    hideProgress() {
        const progressBar = this.statusIndicator?.querySelector('.sync-progress-fill');
        if (progressBar) {
            progressBar.style.width = '0%';
        }
    }
}

export default SyncUI;
