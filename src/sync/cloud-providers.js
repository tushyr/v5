/**
 * Cloud Storage Providers for Cross-Device Sync
 */

/**
 * Base Cloud Provider Interface
 */
class CloudProvider {
    constructor() {
        this.authenticated = false;
        this.credentials = null;
    }

    async authenticate(credentials) {
        throw new Error('authenticate method must be implemented');
    }

    async saveData(type, data, deviceId) {
        throw new Error('saveData method must be implemented');
    }

    async deleteData(type, id, deviceId) {
        throw new Error('deleteData method must be implemented');
    }

    async getAllData(since = 0) {
        throw new Error('getAllData method must be implemented');
    }

    async testConnection() {
        throw new Error('testConnection method must be implemented');
    }
}

/**
 * LocalStorage Provider (fallback)
 */
class LocalStorageProvider extends CloudProvider {
    constructor() {
        super();
        this.authenticated = true; // Always available
    }

    async authenticate() {
        return true;
    }

    async saveData(type, data) {
        const key = `sync_${type}`;
        const existing = JSON.parse(localStorage.getItem(key) || '[]');
        const index = existing.findIndex(item => item.id === data.id);
        
        data.lastModified = Date.now();
        
        if (index >= 0) {
            existing[index] = data;
        } else {
            existing.push(data);
        }
        
        localStorage.setItem(key, JSON.stringify(existing));
    }

    async deleteData(type, id) {
        const key = `sync_${type}`;
        const existing = JSON.parse(localStorage.getItem(key) || '[]');
        const filtered = existing.filter(item => item.id !== id);
        localStorage.setItem(key, JSON.stringify(filtered));
    }

    async getAllData(since = 0) {
        const types = ['memories', 'letters', 'settings'];
        const result = {};
        
        for (const type of types) {
            const key = `sync_${type}`;
            const data = JSON.parse(localStorage.getItem(key) || '[]');
            result[type] = data.filter(item => (item.lastModified || 0) > since);
        }
        
        return result;
    }

    async testConnection() {
        return true;
    }
}

/**
 * Google Drive Provider
 */
class GoogleDriveProvider extends CloudProvider {
    constructor() {
        super();
        this.appFolderId = null;
        this.fileIds = {};
    }

    async authenticate(credentials) {
        if (!credentials || !credentials.accessToken) {
            throw new Error('Google Drive access token required');
        }
        
        this.credentials = credentials;
        
        // Test the connection
        await this.testConnection();
        
        // Create/find app folder
        await this.initializeAppFolder();
        
        this.authenticated = true;
    }

    async testConnection() {
        const response = await fetch('https://www.googleapis.com/drive/v3/about?fields=user', {
            headers: {
                'Authorization': `Bearer ${this.credentials.accessToken}`
            }
        });
        
        if (!response.ok) {
            throw new Error('Failed to connect to Google Drive');
        }
        
        return await response.json();
    }

    async initializeAppFolder() {
        // Check if app folder exists
        const searchResponse = await fetch(
            `https://www.googleapis.com/drive/v3/files?q=name='ForYouApp' and mimeType='application/vnd.google-apps.folder'`,
            {
                headers: {
                    'Authorization': `Bearer ${this.credentials.accessToken}`
                }
            }
        );
        
        const searchData = await searchResponse.json();
        
        if (searchData.files && searchData.files.length > 0) {
            this.appFolderId = searchData.files[0].id;
        } else {
            // Create app folder
            const createResponse = await fetch('https://www.googleapis.com/drive/v3/files', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.credentials.accessToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    name: 'ForYouApp',
                    mimeType: 'application/vnd.google-apps.folder'
                })
            });
            
            const folderData = await createResponse.json();
            this.appFolderId = folderData.id;
        }
    }

    async saveData(type, data) {
        const fileName = `${type}.json`;
        const content = JSON.stringify(data, null, 2);
        
        // Check if file exists
        if (!this.fileIds[type]) {
            await this.loadFileIds();
        }
        
        if (this.fileIds[type]) {
            // Update existing file
            await fetch(`https://www.googleapis.com/upload/drive/v3/files/${this.fileIds[type]}?uploadType=media`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${this.credentials.accessToken}`,
                    'Content-Type': 'application/json'
                },
                body: content
            });
        } else {
            // Create new file
            const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.credentials.accessToken}`,
                    'Content-Type': 'multipart/related; boundary=boundary123'
                },
                body: this.buildMultipartBody(fileName, content, this.appFolderId)
            });
            
            const fileData = await response.json();
            this.fileIds[type] = fileData.id;
        }
    }

    async deleteData(type, id) {
        // For this implementation, we'll load all data, remove the item, and save back
        const allData = await this.getAllData();
        if (allData[type]) {
            allData[type] = allData[type].filter(item => item.id !== id);
            await this.saveData(type, allData[type]);
        }
    }

    async getAllData(since = 0) {
        if (!this.appFolderId) {
            await this.initializeAppFolder();
        }
        
        await this.loadFileIds();
        
        const result = {};
        const types = ['memories', 'letters', 'settings'];
        
        for (const type of types) {
            if (this.fileIds[type]) {
                try {
                    const response = await fetch(`https://www.googleapis.com/drive/v3/files/${this.fileIds[type]}?alt=media`, {
                        headers: {
                            'Authorization': `Bearer ${this.credentials.accessToken}`
                        }
                    });
                    
                    if (response.ok) {
                        const data = await response.json();
                        result[type] = Array.isArray(data) ? data.filter(item => (item.lastModified || 0) > since) : [];
                    } else {
                        result[type] = [];
                    }
                } catch (error) {
                    console.error(`Failed to load ${type} from Google Drive:`, error);
                    result[type] = [];
                }
            } else {
                result[type] = [];
            }
        }
        
        return result;
    }

    async loadFileIds() {
        const searchResponse = await fetch(
            `https://www.googleapis.com/drive/v3/files?q='${this.appFolderId}' in parents`,
            {
                headers: {
                    'Authorization': `Bearer ${this.credentials.accessToken}`
                }
            }
        );
        
        const data = await searchResponse.json();
        
        if (data.files) {
            for (const file of data.files) {
                const type = file.name.replace('.json', '');
                this.fileIds[type] = file.id;
            }
        }
    }

    buildMultipartBody(fileName, content, parentId) {
        const metadata = {
            name: fileName,
            parents: [parentId]
        };
        
        const metadataBlob = JSON.stringify(metadata);
        
        return `--boundary123\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataBlob}\r\n--boundary123\r\nContent-Type: application/json\r\n\r\n${content}\r\n--boundary123--`;
    }
}

/**
 * Dropbox Provider
 */
class DropboxProvider extends CloudProvider {
    constructor() {
        super();
        this.basePath = '/ForYouApp';
    }

    async authenticate(credentials) {
        if (!credentials || !credentials.accessToken) {
            throw new Error('Dropbox access token required');
        }
        
        this.credentials = credentials;
        
        // Test the connection
        await this.testConnection();
        
        // Create app folder if it doesn't exist
        await this.initializeAppFolder();
        
        this.authenticated = true;
    }

    async testConnection() {
        const response = await fetch('https://api.dropboxapi.com/2/users/get_current_account', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${this.credentials.accessToken}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error('Failed to connect to Dropbox');
        }
        
        return await response.json();
    }

    async initializeAppFolder() {
        try {
            await fetch('https://api.dropboxapi.com/2/files/create_folder_v2', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.credentials.accessToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    path: this.basePath,
                    autorename: false
                })
            });
        } catch (error) {
            // Folder might already exist, that's OK
        }
    }

    async saveData(type, data) {
        const path = `${this.basePath}/${type}.json`;
        const content = JSON.stringify(data, null, 2);
        
        const response = await fetch('https://content.dropboxapi.com/2/files/upload', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${this.credentials.accessToken}`,
                'Content-Type': 'application/octet-stream',
                'Dropbox-API-Arg': JSON.stringify({
                    path: path,
                    mode: 'overwrite',
                    autorename: false
                })
            },
            body: content
        });
        
        if (!response.ok) {
            throw new Error(`Failed to save ${type} to Dropbox`);
        }
    }

    async deleteData(type, id) {
        // Load all data, remove item, save back
        const allData = await this.getAllData();
        if (allData[type]) {
            allData[type] = allData[type].filter(item => item.id !== id);
            await this.saveData(type, allData[type]);
        }
    }

    async getAllData(since = 0) {
        const result = {};
        const types = ['memories', 'letters', 'settings'];
        
        for (const type of types) {
            try {
                const path = `${this.basePath}/${type}.json`;
                const response = await fetch('https://content.dropboxapi.com/2/files/download', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${this.credentials.accessToken}`,
                        'Dropbox-API-Arg': JSON.stringify({ path })
                    }
                });
                
                if (response.ok) {
                    const data = await response.json();
                    result[type] = Array.isArray(data) ? data.filter(item => (item.lastModified || 0) > since) : [];
                } else {
                    result[type] = [];
                }
            } catch (error) {
                console.error(`Failed to load ${type} from Dropbox:`, error);
                result[type] = [];
            }
        }
        
        return result;
    }
}

/**
 * iCloud Provider (Web-based using CloudKit JS)
 */
class ICloudProvider extends CloudProvider {
    constructor() {
        super();
        this.containerId = 'iCloud.com.foryouapp';
        this.cloudKit = null;
    }

    async authenticate(credentials) {
        if (!window.CloudKit) {
            throw new Error('CloudKit JS not loaded. Please include the CloudKit JS library.');
        }
        
        this.cloudKit = window.CloudKit;
        
        await this.cloudKit.configure({
            containerId: this.containerId,
            apiTokenAuth: {
                apiToken: credentials.apiToken,
                persist: true
            }
        });
        
        const userIdentity = await this.cloudKit.authenticateUser();
        if (!userIdentity) {
            throw new Error('Failed to authenticate with iCloud');
        }
        
        this.authenticated = true;
    }

    async testConnection() {
        if (!this.cloudKit) {
            throw new Error('CloudKit not initialized');
        }
        
        return await this.cloudKit.userIdentity;
    }

    async saveData(type, data) {
        const database = this.cloudKit.database;
        
        // Convert data to CloudKit records
        const records = data.map(item => ({
            recordType: type,
            recordName: item.id,
            fields: {
                data: { value: JSON.stringify(item) },
                lastModified: { value: new Date(item.lastModified || Date.now()) }
            }
        }));
        
        for (const record of records) {
            await database.saveRecord(record);
        }
    }

    async deleteData(type, id) {
        const database = this.cloudKit.database;
        await database.deleteRecord({
            recordType: type,
            recordName: id
        });
    }

    async getAllData(since = 0) {
        const database = this.cloudKit.database;
        const result = {};
        const types = ['memories', 'letters', 'settings'];
        
        for (const type of types) {
            try {
                const query = {
                    recordType: type,
                    filterBy: since > 0 ? [{
                        fieldName: 'lastModified',
                        comparator: 'GREATER_THAN',
                        fieldValue: { value: new Date(since) }
                    }] : []
                };
                
                const response = await database.performQuery(query);
                result[type] = response.records.map(record => 
                    JSON.parse(record.fields.data.value)
                );
            } catch (error) {
                console.error(`Failed to load ${type} from iCloud:`, error);
                result[type] = [];
            }
        }
        
        return result;
    }
}

/**
 * FREE Browser Sync Provider (Enhanced LocalStorage)
 * Uses browser's built-in sync + real-time cross-tab communication
 */
class BrowserSyncProvider extends LocalStorageProvider {
    constructor() {
        super();
        this.setupCrossTabSync();
    }

    setupCrossTabSync() {
        // Listen for changes in other tabs
        if (window.BroadcastChannel) {
            this.channel = new BroadcastChannel('foryou_sync');
            this.channel.addEventListener('message', (event) => {
                this.handleCrossTabChange(event.data);
            });
        }

        // Fallback: storage events
        window.addEventListener('storage', (e) => {
            if (e.key && e.key.startsWith('sync_')) {
                this.handleStorageChange(e);
            }
        });
    }

    async saveData(type, data) {
        // Save locally first
        await super.saveData(type, data);
        
        // Broadcast to other tabs for real-time sync
        if (this.channel) {
            this.channel.postMessage({
                type: 'data-change',
                dataType: type,
                data: data,
                timestamp: Date.now()
            });
        }
    }

    handleCrossTabChange(message) {
        if (message.type === 'data-change') {
            // Emit event for UI to refresh
            window.dispatchEvent(new CustomEvent('cross-tab-sync', {
                detail: {
                    type: message.dataType,
                    data: message.data
                }
            }));
        }
    }

    handleStorageChange(event) {
        // Handle storage events from other tabs
        const type = event.key.replace('sync_', '');
        window.dispatchEvent(new CustomEvent('cross-tab-sync', {
            detail: {
                type: type,
                data: event.newValue ? JSON.parse(event.newValue) : null
            }
        }));
    }
}

/**
 * FREE GitHub Gist Provider
 * Uses GitHub's free Gist service as cloud storage
 */
class GitHubGistProvider extends CloudProvider {
    constructor() {
        super();
        this.gistId = localStorage.getItem('foryou_gist_id');
    }

    async authenticate(credentials) {
        if (!credentials || !credentials.accessToken) {
            throw new Error('GitHub personal access token required');
        }
        
        this.credentials = credentials;
        
        // Test the connection
        const response = await fetch('https://api.github.com/user', {
            headers: { 'Authorization': `token ${credentials.accessToken}` }
        });
        
        if (!response.ok) {
            throw new Error('Invalid GitHub token');
        }
        
        this.authenticated = true;
        return true;
    }

    async saveData(type, data) {
        if (!this.authenticated) throw new Error('Not authenticated');

        const gistData = {
            description: 'ForYou App Sync Data (Private)',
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
                'Authorization': `token ${this.credentials.accessToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(gistData)
        });

        if (!response.ok) {
            throw new Error('Failed to save to GitHub Gist');
        }

        if (!this.gistId) {
            const result = await response.json();
            this.gistId = result.id;
            localStorage.setItem('foryou_gist_id', this.gistId);
        }
    }

    async getAllData(since = 0) {
        if (!this.gistId || !this.authenticated) return {};

        const response = await fetch(`https://api.github.com/gists/${this.gistId}`, {
            headers: { 'Authorization': `token ${this.credentials.accessToken}` }
        });

        if (!response.ok) return {};

        const gist = await response.json();
        const result = {};

        Object.entries(gist.files || {}).forEach(([filename, file]) => {
            const type = filename.replace('.json', '');
            try {
                const data = JSON.parse(file.content);
                result[type] = Array.isArray(data) ? 
                    data.filter(item => (item.lastModified || 0) > since) : 
                    [];
            } catch (error) {
                result[type] = [];
            }
        });

        return result;
    }

    async testConnection() {
        return this.authenticated;
    }

    async deleteData(type, id) {
        // For simplicity, reload all data, remove item, and save back
        const allData = await this.getAllData();
        if (allData[type]) {
            allData[type] = allData[type].filter(item => item.id !== id);
            await this.saveData(type, allData[type]);
        }
    }
}

/**
 * FREE Firebase Provider
 * Uses Google's free Firebase Realtime Database
 */
class FirebaseProvider extends CloudProvider {
    constructor() {
        super();
        this.baseUrl = null;
        this.apiKey = null;
    }

    async authenticate(credentials) {
        if (!credentials || !credentials.apiKey || !credentials.projectId) {
            throw new Error('Firebase API key and project ID required');
        }
        
        this.apiKey = credentials.apiKey;
        this.baseUrl = `https://${credentials.projectId}-default-rtdb.firebaseio.com`;
        
        // Test connection
        await this.testConnection();
        this.authenticated = true;
        return true;
    }

    async testConnection() {
        const response = await fetch(`${this.baseUrl}/.json`);
        if (!response.ok) {
            throw new Error('Failed to connect to Firebase');
        }
        return true;
    }

    async saveData(type, data) {
        if (!this.authenticated) throw new Error('Not authenticated');

        const response = await fetch(`${this.baseUrl}/${type}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        if (!response.ok) {
            throw new Error('Failed to save to Firebase');
        }
    }

    async getAllData(since = 0) {
        if (!this.authenticated) return {};

        const types = ['memories', 'letters', 'settings'];
        const result = {};

        for (const type of types) {
            try {
                const response = await fetch(`${this.baseUrl}/${type}.json`);
                if (response.ok) {
                    const data = await response.json();
                    result[type] = Array.isArray(data) ? 
                        data.filter(item => (item.lastModified || 0) > since) : 
                        [];
                } else {
                    result[type] = [];
                }
            } catch (error) {
                result[type] = [];
            }
        }

        return result;
    }

    async deleteData(type, id) {
        // Load all data, remove item, save back
        const allData = await this.getAllData();
        if (allData[type]) {
            allData[type] = allData[type].filter(item => item.id !== id);
            await this.saveData(type, allData[type]);
        }
    }
}

// Export all providers (including free ones)
export {
    CloudProvider,
    LocalStorageProvider,
    BrowserSyncProvider,
    GitHubGistProvider,
    FirebaseProvider,
    GoogleDriveProvider,
    DropboxProvider,
    ICloudProvider
};
