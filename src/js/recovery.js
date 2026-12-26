/**
 * One atomic recovery slot, with immutable sources shared between checkpoints.
 */
class RecoveryConflictError extends Error {
  constructor() {
    super('Another tab owns or has changed the local copy. Take over explicitly to replace it.');
    this.name = 'RecoveryConflictError';
  }
}

class RecoveryStore {
  constructor({ name = 'kollageen-recovery', indexedDB = globalThis.indexedDB,
    locks = globalThis.navigator?.locks, onLost = () => {} } = {}) {
    this.name = name;
    this.indexedDB = indexedDB;
    this.locks = locks;
    this.onLost = onLost;
    this.owner = crypto.randomUUID();
    this.revision = 0;
    this.sources = new Map();
  }

  async open() {
    if (this.db) return this.db;
    if (!this.indexedDB) throw new Error('IndexedDB is unavailable.');
    if (!this.opening) {
      this.opening = new Promise((resolve, reject) => {
        const request = this.indexedDB.open(this.name, 1);
        let finished = false;
        const fail = error => {
          finished = true;
          clearTimeout(timer);
          reject(error);
        };
        const timer = setTimeout(() => fail(new Error('Opening local recovery storage timed out. Retry to restore the kept copy.')), 15000);
        request.onupgradeneeded = () => {
          request.result.createObjectStore('state');
          request.result.createObjectStore('sources');
        };
        request.onerror = () => fail(request.error);
        request.onblocked = () => fail(new Error('Local recovery storage is blocked by another window.'));
        request.onsuccess = () => {
          clearTimeout(timer);
          if (finished) {
            request.result.close();
            return;
          }
          finished = true;
          this.db = request.result;
          this.db.onversionchange = () => {
            this.db.close();
            this.db = null;
            this.opening = null;
            this.owned = false;
            this.onLost(new Error('Local recovery storage changed in another window.'));
          };
          resolve(this.db);
        };
      }).catch(error => {
        this.opening = null;
        throw error;
      });
    }
    return this.opening;
  }

  async read() {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['state', 'sources'], 'readonly');
      let head, checkpoint, result = null, failure;
      const timer = setTimeout(() => {
        failure = new Error('Reading local recovery storage timed out. The stored copy was kept.');
        this.abortTimedOutTransaction(tx, failure, reject);
      }, 15000);
      const sourceMap = new Map();
      const headRequest = tx.objectStore('state').get('head');
      headRequest.onsuccess = () => {
        head = headRequest.result;
        this.revision = head?.revision ?? 0;
        this.hasHistory = !!head;
      };
      const request = tx.objectStore('state').get('checkpoint');
      request.onsuccess = () => {
        checkpoint = request.result;
        if (!checkpoint) return;
        if (checkpoint.version !== 1 || checkpoint.project?.format !== 'kollageen-project' ||
            checkpoint.project.version !== 2 || !Array.isArray(checkpoint.project.collage?.images)) {
          failure = new Error('The local copy is corrupt or uses a newer format.');
          tx.abort();
          return;
        }
        result = structuredClone(checkpoint);
        const imagesBySource = new Map();
        for (const image of result.project.collage.images) {
          if (!image || typeof image.sourceId !== 'string') {
            failure = new Error('The local copy contains an invalid source reference.');
            tx.abort();
            return;
          }
          const sourceId = image.sourceId;
          if (!imagesBySource.has(sourceId)) imagesBySource.set(sourceId, []);
          imagesBySource.get(sourceId).push(image);
        }
        for (const [sourceId, images] of imagesBySource) {
          const source = tx.objectStore('sources').get(sourceId);
          source.onsuccess = () => {
            if (typeof source.result !== 'string') {
              failure = new Error('An original image is missing from the local copy.');
              tx.abort();
              return;
            }
            for (const image of images) {
              image.src = source.result;
              delete image.sourceId;
            }
            sourceMap.set(source.result, sourceId);
          };
        }
      };
      tx.oncomplete = () => {
        clearTimeout(timer);
        if ((head && (!Number.isSafeInteger(head.revision) || head.revision < 0)) || (checkpoint && !head)) {
          reject(new Error('The local copy contains invalid revision metadata.'));
          return;
        }
        this.revision = head?.revision ?? 0;
        this.hasHistory = !!head;
        this.sources = sourceMap;
        resolve(result);
      };
      tx.onabort = () => {
        clearTimeout(timer);
        reject(failure || tx.error || new Error('Could not read the local copy.'));
      };
    });
  }

  async acquireLock(takeover) {
    if (!this.locks || this.releaseLock) return;
    await new Promise((resolve, reject) => {
      this.lockTask = this.locks.request(`${this.name}-writer`,
        takeover ? { steal: true } : { ifAvailable: true }, async lock => {
          if (!lock) {
            reject(new RecoveryConflictError());
            return;
          }
          await new Promise(release => {
            this.releaseLock = release;
            resolve();
          });
        }).catch(error => {
          const held = !!this.releaseLock;
          this.releaseLock?.();
          this.releaseLock = null;
          this.owned = false;
          reject(error);
          if (held) this.onLost(new RecoveryConflictError());
        });
    });
  }

  async claim(takeover = false) {
    await this.open();
    await this.acquireLock(takeover);
    try {
      await this.change((state, sources, head) => {
        if (!takeover && (head.revision !== this.revision ||
            (!this.locks && head.owner && head.owner !== this.owner))) {
          throw new RecoveryConflictError();
        }
        this.claimedRevision = head.revision;
        state.put({ ...head, owner: this.owner }, 'head');
      });
      this.revision = this.claimedRevision;
      this.owned = true;
      if (takeover) this.sources.clear();
    } catch (error) {
      this.owned = false;
      this.releaseLock?.();
      this.releaseLock = null;
      throw error;
    }
  }

  async change(edit) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['state', 'sources'], 'readwrite');
      let failure;
      const timer = setTimeout(() => {
        failure = new Error('Updating local recovery storage timed out. The previous complete copy was kept.');
        this.abortTimedOutTransaction(tx, failure, reject);
      }, 15000);
      const state = tx.objectStore('state');
      const request = state.get('head');
      request.onsuccess = () => {
        try {
          edit(state, tx.objectStore('sources'), request.result || { revision: 0, owner: null });
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => {
        clearTimeout(timer);
        resolve();
      };
      tx.onabort = () => {
        clearTimeout(timer);
        reject(failure || tx.error || new Error('The local storage transaction did not complete.'));
      };
    });
  }

  abortTimedOutTransaction(tx, error, reject) {
    try {
      tx.abort();
    } catch (abortError) {
      if (abortError.name !== 'InvalidStateError') {
        reject(abortError);
        return;
      }
    }
    reject(error);
  }

  checkOwner(head) {
    if (!this.owned || head.owner !== this.owner || head.revision !== this.revision) {
      this.owned = false;
      throw new RecoveryConflictError();
    }
  }

  async write(project, documentId) {
    const nextSources = new Map();
    const stored = structuredClone(project);
    const additions = new Map();
    for (const image of stored.collage.images) {
      if (!nextSources.has(image.src)) {
        const id = this.sources.get(image.src) || crypto.randomUUID();
        nextSources.set(image.src, id);
        if (!this.sources.has(image.src)) additions.set(id, image.src);
      }
      image.sourceId = nextSources.get(image.src);
      delete image.src;
    }
    const savedAt = Date.now();
    await this.change((state, sources, head) => {
      this.checkOwner(head);
      // Takeover may have invalidated the cache; only the new complete slot survives.
      if (!this.sources.size) sources.clear();
      for (const [id, src] of additions) sources.put(src, id);
      for (const [src, id] of this.sources) {
        if (!nextSources.has(src)) sources.delete(id);
      }
      state.put({ version: 1, project: stored, documentId, savedAt }, 'checkpoint');
      state.put({ revision: head.revision + 1, owner: this.owner }, 'head');
    });
    this.revision++;
    this.hasHistory = true;
    this.sources = nextSources;
    return savedAt;
  }

  async forget() {
    await this.change((state, sources, head) => {
      this.checkOwner(head);
      state.delete('checkpoint');
      sources.clear();
      state.put({ revision: head.revision + 1, owner: this.owner }, 'head');
    });
    this.revision++;
    this.hasHistory = true;
    this.sources.clear();
  }

  async release() {
    try {
      if (this.db && this.owned) {
        await this.change((state, sources, head) => {
          if (head.owner === this.owner) state.put({ ...head, owner: null }, 'head');
        });
      }
    } finally {
      this.owned = false;
      this.releaseLock?.();
      this.releaseLock = null;
    }
  }
}
