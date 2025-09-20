// User-specific token storage (in production, use database)
const userTokens: Map<string, any> = new Map();

export const setUserTokens = (userId: string, tokens: any) => {
  userTokens.set(userId, tokens);
  console.log(`✅ User tokens stored for user: ${userId}`);
};

export const getUserTokens = (userId: string): any => {
  return userTokens.get(userId);
};

export const clearUserTokens = (userId: string) => {
  userTokens.delete(userId);
  console.log(`🗑️ User tokens cleared for user: ${userId}`);
};

export const hasUserTokens = (userId: string): boolean => {
  return userTokens.has(userId);
};