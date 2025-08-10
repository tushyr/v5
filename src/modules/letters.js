/**
 * Enhanced Letter Management System
 * Handles drafts, templates, encryption, attachments, and reminders
 */

class LetterManager {
  constructor(stateManager) {
    this.stateManager = stateManager;
    this.letters = [];
    this.drafts = [];
    this.templates = [];
    this.isEncryptionEnabled = false;
    this.encryptionKey = null;
    
    this.init();
  }

  /**
   * Initialize letter manager
   */
  init() {
    // Load existing data
    this.loadLetters();
    this.loadDrafts();
    this.loadTemplates();
    
    // Initialize default templates
    this.initializeDefaultTemplates();
    
    // Listen for state changes
    this.stateManager.on('letters:updated', (letters) => {
      this.letters = letters;
    });
    
    console.log('LetterManager initialized');
  }

  /**
   * Load letters from storage
   */
  loadLetters() {
    this.letters = this.stateManager.getData('letters') || [];
  }

  /**
   * Load drafts from storage
   */
  loadDrafts() {
    this.drafts = this.stateManager.getData('letterDrafts') || [];
  }

  /**
   * Load templates from storage
   */
  loadTemplates() {
    this.templates = this.stateManager.getData('letterTemplates') || [];
  }

  /**
   * Initialize default romantic templates
   */
  initializeDefaultTemplates() {
    if (this.templates.length === 0) {
      const defaultTemplates = [
        {
          id: 'romantic_1',
          name: 'Missing You',
          category: 'romantic',
          content: `My dearest,

Every moment apart feels like an eternity. I find myself thinking of you constantly, remembering the way you smile, the sound of your laugh, and the warmth of your embrace.

I miss [specific memory here] and can't wait to create more beautiful moments together.

All my love,
[Your name]`
        },
        {
          id: 'romantic_2',
          name: 'Gratitude Letter',
          category: 'romantic',
          content: `My love,

I wanted to take a moment to tell you how grateful I am for you. You bring so much joy, love, and meaning to my life.

Thank you for [specific things you're grateful for].

You make every day brighter just by being you.

Forever yours,
[Your name]`
        },
        {
          id: 'encouragement_1',
          name: 'You Are Strong',
          category: 'encouragement',
          content: `Dear [Name],

I know things have been tough lately, but I want you to know how strong and capable you are. You've overcome challenges before, and I have complete faith in your ability to get through this too.

Remember: [specific encouragement or memory of their strength]

I'm here for you, always.

With love and support,
[Your name]`
        },
        {
          id: 'milestone_1',
          name: 'Celebrating You',
          category: 'celebration',
          content: `My wonderful [Name],

Today is special because it's all about celebrating you! [Reason for celebration]

I'm so proud of [specific achievement or quality] and excited to see what amazing things you'll do next.

Here's to you and all the joy you bring to the world!

Celebrating with love,
[Your name]`
        }
      ];

      this.templates = defaultTemplates;
      this.saveTemplates();
    }
  }

  /**
   * Create a new letter
   */
  createLetter(letterData) {
    const letter = {
      id: this.generateId(),
      content: letterData.content || '',
      subject: letterData.subject || '',
      isRead: false,
      isFavorite: false,
      tags: letterData.tags || [],
      attachments: letterData.attachments || [],
      isEncrypted: letterData.isEncrypted || false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...letterData
    };

    // Encrypt if needed
    if (this.isEncryptionEnabled && letter.isEncrypted) {
      letter.content = this.encrypt(letter.content);
    }

    this.letters.push(letter);
    this.saveLetters();
    
    this.stateManager.emit('letter:created', letter);
    return letter;
  }

  /**
   * Update existing letter
   */
  updateLetter(id, updates) {
    const index = this.letters.findIndex(l => l.id === id);
    if (index === -1) return null;

    const letter = this.letters[index];
    
    // Handle encryption changes
    if (updates.isEncrypted !== undefined && updates.isEncrypted !== letter.isEncrypted) {
      if (updates.isEncrypted && this.isEncryptionEnabled) {
        // Encrypt content
        updates.content = this.encrypt(updates.content || letter.content);
      } else if (!updates.isEncrypted && letter.isEncrypted) {
        // Decrypt content
        updates.content = this.decrypt(updates.content || letter.content);
      }
    }

    const updatedLetter = {
      ...letter,
      ...updates,
      updatedAt: new Date().toISOString()
    };

    this.letters[index] = updatedLetter;
    this.saveLetters();
    
    this.stateManager.emit('letter:updated', updatedLetter);
    return updatedLetter;
  }

  /**
   * Delete letter
   */
  deleteLetter(id) {
    const index = this.letters.findIndex(l => l.id === id);
    if (index === -1) return false;

    const letter = this.letters[index];
    this.letters.splice(index, 1);
    this.saveLetters();
    
    this.stateManager.emit('letter:deleted', letter);
    return true;
  }

  /**
   * Get letter by ID with decryption
   */
  getLetter(id, decrypt = true) {
    const letter = this.letters.find(l => l.id === id);
    if (!letter) return null;

    if (decrypt && letter.isEncrypted && this.isEncryptionEnabled) {
      return {
        ...letter,
        content: this.decrypt(letter.content)
      };
    }

    return letter;
  }

  /**
   * Get all letters with optional filtering
   */
  getLetters(filters = {}) {
    let result = [...this.letters];

    // Filter by read status
    if (filters.unreadOnly) {
      result = result.filter(l => !l.isRead);
    }

    // Filter by favorites
    if (filters.favoritesOnly) {
      result = result.filter(l => l.isFavorite);
    }

    // Filter by tags
    if (filters.tags && filters.tags.length > 0) {
      result = result.filter(l => 
        filters.tags.some(tag => l.tags.includes(tag))
      );
    }

    // Search in content
    if (filters.search) {
      const searchTerm = filters.search.toLowerCase();
      result = result.filter(l => {
        const content = l.isEncrypted && this.isEncryptionEnabled 
          ? this.decrypt(l.content) 
          : l.content;
        return content.toLowerCase().includes(searchTerm) ||
               l.subject.toLowerCase().includes(searchTerm);
      });
    }

    // Sort
    result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return result;
  }

  /**
   * Mark letter as read
   */
  markAsRead(id) {
    return this.updateLetter(id, { isRead: true });
  }

  /**
   * Toggle favorite status
   */
  toggleFavorite(id) {
    const letter = this.getLetter(id);
    if (!letter) return null;

    return this.updateLetter(id, { isFavorite: !letter.isFavorite });
  }

  /**
   * Draft Management
   */
  saveDraft(draftData) {
    const existingDraftIndex = this.drafts.findIndex(d => d.id === draftData.id);
    
    const draft = {
      id: draftData.id || this.generateId(),
      content: draftData.content || '',
      subject: draftData.subject || '',
      tags: draftData.tags || [],
      lastSaved: new Date().toISOString(),
      ...draftData
    };

    if (existingDraftIndex >= 0) {
      this.drafts[existingDraftIndex] = draft;
    } else {
      this.drafts.push(draft);
    }

    this.saveDrafts();
    this.stateManager.emit('draft:saved', draft);
    return draft;
  }

  getDrafts() {
    return this.drafts.sort((a, b) => new Date(b.lastSaved) - new Date(a.lastSaved));
  }

  deleteDraft(id) {
    const index = this.drafts.findIndex(d => d.id === id);
    if (index === -1) return false;

    const draft = this.drafts[index];
    this.drafts.splice(index, 1);
    this.saveDrafts();
    
    this.stateManager.emit('draft:deleted', draft);
    return true;
  }

  convertDraftToLetter(draftId) {
    const draft = this.drafts.find(d => d.id === draftId);
    if (!draft) return null;

    const letter = this.createLetter({
      content: draft.content,
      subject: draft.subject,
      tags: draft.tags
    });

    this.deleteDraft(draftId);
    return letter;
  }

  /**
   * Template Management
   */
  createTemplate(templateData) {
    const template = {
      id: this.generateId(),
      name: templateData.name || 'Untitled Template',
      category: templateData.category || 'custom',
      content: templateData.content || '',
      isCustom: true,
      createdAt: new Date().toISOString(),
      ...templateData
    };

    this.templates.push(template);
    this.saveTemplates();
    
    this.stateManager.emit('template:created', template);
    return template;
  }

  getTemplates(category = null) {
    let result = [...this.templates];
    
    if (category) {
      result = result.filter(t => t.category === category);
    }
    
    return result.sort((a, b) => a.name.localeCompare(b.name));
  }

  getTemplateCategories() {
    const categories = new Set(this.templates.map(t => t.category));
    return Array.from(categories).sort();
  }

  deleteTemplate(id) {
    const index = this.templates.findIndex(t => t.id === id);
    if (index === -1) return false;

    const template = this.templates[index];
    
    // Don't allow deletion of default templates
    if (!template.isCustom) return false;

    this.templates.splice(index, 1);
    this.saveTemplates();
    
    this.stateManager.emit('template:deleted', template);
    return true;
  }

  /**
   * Attachment Management
   */
  async addAttachment(letterId, file) {
    try {
      const attachment = {
        id: this.generateId(),
        name: file.name,
        type: file.type,
        size: file.size,
        data: await this.fileToBase64(file),
        addedAt: new Date().toISOString()
      };

      const letter = this.getLetter(letterId);
      if (!letter) throw new Error('Letter not found');

      const attachments = [...(letter.attachments || []), attachment];
      this.updateLetter(letterId, { attachments });

      return attachment;
    } catch (error) {
      console.error('Failed to add attachment:', error);
      throw error;
    }
  }

  removeAttachment(letterId, attachmentId) {
    const letter = this.getLetter(letterId);
    if (!letter) return false;

    const attachments = letter.attachments.filter(a => a.id !== attachmentId);
    this.updateLetter(letterId, { attachments });
    
    return true;
  }

  /**
   * Encryption Methods
   */
  enableEncryption(password) {
    this.isEncryptionEnabled = true;
    this.encryptionKey = this.generateEncryptionKey(password);
    this.stateManager.emit('encryption:enabled');
  }

  disableEncryption() {
    this.isEncryptionEnabled = false;
    this.encryptionKey = null;
    this.stateManager.emit('encryption:disabled');
  }

  encrypt(text) {
    if (!this.isEncryptionEnabled || !this.encryptionKey) return text;
    
    // Simple XOR encryption (in production, use proper encryption libraries)
    let encrypted = '';
    for (let i = 0; i < text.length; i++) {
      encrypted += String.fromCharCode(
        text.charCodeAt(i) ^ this.encryptionKey.charCodeAt(i % this.encryptionKey.length)
      );
    }
    return btoa(encrypted);
  }

  decrypt(encryptedText) {
    if (!this.isEncryptionEnabled || !this.encryptionKey) return encryptedText;
    
    try {
      const decoded = atob(encryptedText);
      let decrypted = '';
      for (let i = 0; i < decoded.length; i++) {
        decrypted += String.fromCharCode(
          decoded.charCodeAt(i) ^ this.encryptionKey.charCodeAt(i % this.encryptionKey.length)
        );
      }
      return decrypted;
    } catch (error) {
      console.warn('Failed to decrypt text:', error);
      return encryptedText;
    }
  }

  generateEncryptionKey(password) {
    // Simple key derivation (in production, use PBKDF2 or similar)
    let hash = 0;
    for (let i = 0; i < password.length; i++) {
      const char = password.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Statistics and Analytics
   */
  getStatistics() {
    const total = this.letters.length;
    const unread = this.letters.filter(l => !l.isRead).length;
    const favorites = this.letters.filter(l => l.isFavorite).length;
    const encrypted = this.letters.filter(l => l.isEncrypted).length;
    const withAttachments = this.letters.filter(l => l.attachments && l.attachments.length > 0).length;

    return {
      total,
      unread,
      favorites,
      encrypted,
      withAttachments,
      drafts: this.drafts.length,
      templates: this.templates.filter(t => t.isCustom).length
    };
  }

  /**
   * Import/Export
   */
  exportLetters(includeEncrypted = false) {
    const letters = this.letters.filter(l => includeEncrypted || !l.isEncrypted);
    
    const exportData = {
      version: '1.0.0',
      exportDate: new Date().toISOString(),
      totalLetters: letters.length,
      letters: letters.map(letter => ({
        ...letter,
        content: letter.isEncrypted && this.isEncryptionEnabled 
          ? this.decrypt(letter.content) 
          : letter.content
      })),
      templates: this.templates.filter(t => t.isCustom)
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json'
    });

    return {
      blob,
      filename: `letters-export-${new Date().toISOString().split('T')[0]}.json`
    };
  }

  /**
   * Utility Methods
   */
  async fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  /**
   * Storage Methods
   */
  saveLetters() {
    this.stateManager.setData('letters', this.letters);
  }

  saveDrafts() {
    this.stateManager.setData('letterDrafts', this.drafts);
  }

  saveTemplates() {
    this.stateManager.setData('letterTemplates', this.templates);
  }
}

// Export for global use
window.LetterManager = LetterManager;
