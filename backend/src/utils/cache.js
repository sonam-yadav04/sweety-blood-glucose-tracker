import redisClient from '../config/redis.js';

export const REPORT_CACHE_TTL_SECONDS = 300;

export function getUserReportCachePrefix(userId) {
  return `reports:user:${userId}:`;
}

export function buildReportCacheKey(userId, reportType, paramValue) {
  return `${getUserReportCachePrefix(userId)}${reportType}:${paramValue}`;
}

export async function getCachedJson(key) {
  if (!redisClient.isReady) {
    return null;
  }

  try {
    const raw = await redisClient.get(key);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw);
  } catch (err) {
    console.warn(`Redis GET failed for key "${key}":`, err.message);
    return null;
  }
}

export async function setCachedJson(
  key,
  value,
  ttlSeconds = REPORT_CACHE_TTL_SECONDS
) {
  if (!redisClient.isReady) {
    return false;
  }

  try {
    const serialized = JSON.stringify(value);
    await redisClient.set(key, serialized, { EX: ttlSeconds });
    return true;
  } catch (err) {
    console.warn(`Redis SET failed for key "${key}":`, err.message);
    return false;
  }
}

export async function withReportCache(cacheKey, computePayload) {
  const cached = await getCachedJson(cacheKey);
  if (cached !== null) {
    return { payload: cached, cacheHit: true };
  }

  const payload = await computePayload();
  await setCachedJson(cacheKey, payload, REPORT_CACHE_TTL_SECONDS);
  return { payload, cacheHit: false };
}

export async function invalidateUserReportCache(userId) {
  if (!redisClient.isReady) {
    return 0;
  }

  const pattern = `${getUserReportCachePrefix(userId)}*`;

  try {
    const keysToDelete = [];

    for await (const batch of redisClient.scanIterator({
      MATCH: pattern,
      COUNT: 100,
    })) {
      if (Array.isArray(batch)) {
        for (const key of batch) {
          if (key) keysToDelete.push(key);
        }
      } else if (batch) {
        keysToDelete.push(batch);
      }
    }

    if (keysToDelete.length > 0) {
      await redisClient.del(keysToDelete);
    }

    return keysToDelete.length;
  } catch (err) {
    console.warn(
      `Redis cache invalidation failed for user ${userId}:`,
      err.message
    );
    return 0;
  }
}
