import { MongoClient, Db } from 'mongodb'

const uri = process.env.MONGODB_URI // lấy chuỗi kết nối từ biến môi trường(.env)
const options = {
  maxPoolSize: 1,                  // Set to 1 connection per serverless container to support 300+ concurrent Vercel instances
  minPoolSize: 0,                  // Do not maintain idle connections
  connectTimeoutMS: 5000,          // Quick timeout if MongoDB Atlas is unresponsive
  socketTimeoutMS: 30000,          // Socket inactivity timeout
  serverSelectionTimeoutMS: 5000   // Fail fast if server is not selected
}

if (!uri) {
  throw new Error('Please define the MONGODB_URI environment variable inside .env.local')
}

// Validate MongoDB URI format
if (!uri.startsWith('mongodb://') && !uri.startsWith('mongodb+srv://')) {
  console.error('Invalid MongoDB URI:', uri.substring(0, 20) + '...')
  throw new Error('Invalid MongoDB URI format. Must start with mongodb:// or mongodb+srv://')
}

let client: MongoClient

interface GlobalWithMongoClient extends Global {
  _mongoClientPromise?: Promise<MongoClient>
}

const globalWithMongo = globalThis as GlobalWithMongoClient

if (!globalWithMongo._mongoClientPromise) {
  try {
    client = new MongoClient(uri, options)
    globalWithMongo._mongoClientPromise = client.connect()
  } catch (error) {
    console.error('MongoDB connection error:', error)
    throw error
  }
}

const clientPromiseFinal = globalWithMongo._mongoClientPromise!

export default clientPromiseFinal

// Function to connect to database
export async function connectDB(): Promise<Db> {
  try {
    const client = await clientPromiseFinal
    return client.db('CTUT-TEST') // Tên database khớp với MongoDB Compass
  } catch (error) {
    console.error('Database connection failed:', error)
    throw new Error('Failed to connect to database')
  }
}
