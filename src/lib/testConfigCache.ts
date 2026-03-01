// src/lib/testConfigCache.ts
// Simple LRU cache for test configurations

interface CacheEntry<T> {
  data: T
  timestamp: number
}

class TestConfigCache {
  private cache: Map<string, CacheEntry<any>>
  private maxSize: number
  private ttl: number // Time to live in milliseconds

  constructor(maxSize = 100, ttl = 5 * 60 * 1000) { // Default: 100 entries, 5 minutes TTL
    this.cache = new Map()
    this.maxSize = maxSize
    this.ttl = ttl
  }

  get(key: string): any | null {
    const entry = this.cache.get(key)
    
    if (!entry) {
      return null
    }

    // Check if entry has expired
    if (Date.now() - entry.timestamp > this.ttl) {
      this.cache.delete(key)
      return null
    }

    // Move to end (LRU)
    this.cache.delete(key)
    this.cache.set(key, entry)
    
    return entry.data
  }

  set(key: string, data: any): void {
    // If cache is full, remove oldest entry
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value
      if (firstKey) {
        this.cache.delete(firstKey)
      }
    }

    this.cache.set(key, {
      data,
      timestamp: Date.now()
    })
  }

  delete(key: string): void {
    this.cache.delete(key)
  }

  clear(): void {
    this.cache.clear()
  }

  size(): number {
    return this.cache.size
  }

  // Clean expired entries
  cleanExpired(): number {
    const now = Date.now()
    let cleaned = 0

    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > this.ttl) {
        this.cache.delete(key)
        cleaned++
      }
    }

    return cleaned
  }
}

// Global cache instance
const testConfigCache = new TestConfigCache(100, 5 * 60 * 1000) // 5 minutes cache

// Clean expired entries every minute
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const cleaned = testConfigCache.cleanExpired()
    if (cleaned > 0) {
      console.log(`🧹 Cleaned ${cleaned} expired test config cache entries`)
    }
  }, 60 * 1000)
}

export default testConfigCache
