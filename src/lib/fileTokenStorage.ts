// User-specific file-based token storage for development
import fs from 'fs'
import path from 'path'

const TOKENS_DIR = path.join(process.cwd(), 'temp-tokens')

export const saveTokensToFile = (userId: string, tokens: any) => {
  if (process.env.ENABLE_DEV_TOKEN_FILE_STORAGE !== 'true') {
    return
  }

  try {
    // Create directory if it doesn't exist
    if (!fs.existsSync(TOKENS_DIR)) {
      fs.mkdirSync(TOKENS_DIR, { recursive: true })
    }

    const tokenFile = path.join(TOKENS_DIR, `${userId}.json`)
    fs.writeFileSync(tokenFile, JSON.stringify(tokens, null, 2))
    console.log(` Tokens saved to file for user: ${userId}`)
  } catch (error) {
    console.error('Error saving tokens to file:', error)
  }
}

export const loadTokensFromFile = (userId: string) => {
  try {
    const tokenFile = path.join(TOKENS_DIR, `${userId}.json`)
    if (fs.existsSync(tokenFile)) {
      const tokens = JSON.parse(fs.readFileSync(tokenFile, 'utf8'))
      console.log(` Tokens loaded from file for user: ${userId}`)
      return tokens
    }
    return null
  } catch (error) {
    console.error('Error loading tokens from file:', error)
    return null
  }
}

export const clearTokensFile = (userId: string) => {
  try {
    const tokenFile = path.join(TOKENS_DIR, `${userId}.json`)
    if (fs.existsSync(tokenFile)) {
      fs.unlinkSync(tokenFile)
      console.log(` Tokens file cleared for user: ${userId}`)
    }
  } catch (error) {
    console.error('Error clearing tokens file:', error)
  }
}
