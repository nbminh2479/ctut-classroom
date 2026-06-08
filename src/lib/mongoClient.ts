// src/lib/mongoClient.ts
// Optimized MongoDB connection with pooling
import { MongoClient, Db } from 'mongodb'

if (!process.env.MONGODB_URI) {
  throw new Error('Please define the MONGODB_URI environment variable')
}

const uri = process.env.MONGODB_URI
const options = {
  maxPoolSize: 2, // Limit connections for Vercel Serverless environment
  minPoolSize: 0,  // Do not maintain idle connections
  maxIdleTimeMS: 30000, // Close idle connections after 30s
  serverSelectionTimeoutMS: 5000, // Timeout after 5s if server not found
  socketTimeoutMS: 45000, // Close sockets after 45s of inactivity
}

let client: MongoClient
let clientPromise: Promise<MongoClient>

if (process.env.NODE_ENV === 'development') {
  // In development mode, use a global variable to preserve connection across hot reloads
  let globalWithMongo = global as typeof globalThis & {
    _mongoClientPromise?: Promise<MongoClient>
  }

  if (!globalWithMongo._mongoClientPromise) {
    client = new MongoClient(uri, options)
    globalWithMongo._mongoClientPromise = client.connect()
  }
  clientPromise = globalWithMongo._mongoClientPromise
} else {
  // In production mode, create a new client for each instance
  client = new MongoClient(uri, options)
  clientPromise = client.connect()
}

// Helper function to get database connection
export async function getDb(dbName: string = 'CTUT-TEST'): Promise<Db> {
  const client = await clientPromise
  return client.db(dbName)
}

// Export client promise for advanced usage
export { clientPromise }

export default clientPromise
