import Redis from 'ioredis';

import logger from '@/logger';
import { env } from '@/config/env';

const redis = new Redis(env.REDIS_PORT, env.REDIS_HOST, {
  db: env.REDIS_DATABASE,
  commandTimeout: 2000,
  connectTimeout: 2000
});

export const hsetCache = async (key: string, object: object) => {
  try {
    const result = await redis.hset(key, object);
    return result;
  } catch (err) {
    logger.error('Errors when setting cache', { err });
    return null;
  }
};

export const hgetCache = async (key: string, field: string) => {
  try {
    return await redis.hget(key, field);
  } catch (err) {
    logger.error('Errors when getting cache', { err });
    return null;
  }
};
