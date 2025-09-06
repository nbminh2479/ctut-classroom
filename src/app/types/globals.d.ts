// Global types for verification codes
declare global {
  var verificationCodes: {
    [email: string]: {
      code: string
      expiresAt: Date
      purpose: string
    }
  } | undefined
}

export {}
