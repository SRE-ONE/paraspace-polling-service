import { getNumEnv, getRandomValue, getStringEnv } from '@/utils';
import { ServerEnv, NetworkName, NodeEnv, Version } from './types';
import { maxBlockRange } from './batch';

const serverEnv = getStringEnv('SERVER_ENV') as ServerEnv;
const networkEnv = getStringEnv('NETWORK') as NetworkName;
const version = Number(process.env.VERSION || Version.Version2) as Version;

export const isProduction = serverEnv === ServerEnv.Production;

export type PollerConfig = {
  NETWORK: NetworkName;
  NODE_ENV: NodeEnv;
  SERVER_ENV: ServerEnv;
  VERSION: Version;
  POSTGRES_HOST: string;
  POSTGRES_PORT: number;
  POSTGRES_DB: string;
  POSTGRES_USERNAME: string;
  POSTGRES_PASSWORD: string;
  INFURA_GOERLI_WSS: string;
  INFURA_MAINNET_WSS: string;
  OPENSEA_API_KEY: string;
  AUTO_COMPOUND_START_BLOCK: string;
  TIMELOCK_QUEUE_START_BLOCK: string;
  PARA_ACCOUNT_START_BLOCK: string;
  PARASPACE_EVENT_START_BLOCK: string;
  REDIS_PORT: number;
  REDIS_HOST: string;
  REDIS_DATABASE: number;
};

export const env = {
  NETWORK: networkEnv,
  NODE_ENV: getStringEnv('NODE_ENV'),
  SERVER_ENV: serverEnv,
  VERSION: version,
  POSTGRES_HOST: getStringEnv('POSTGRES_HOST'),
  POSTGRES_PORT: getNumEnv('POSTGRES_PORT'),
  POSTGRES_DB: getStringEnv('POSTGRES_DB'),
  POSTGRES_USERNAME: getStringEnv('POSTGRES_USER'),
  POSTGRES_PASSWORD: getStringEnv('POSTGRES_PASSWORD'),
  RPC_WSS_URL: getRandomValue(getStringEnv('RPC_WSS_URL')),
  JSON_RPC_URL: getRandomValue(getStringEnv('JSON_RPC_URL')),
  WSS_RPC_URLS: getStringEnv('WSS_RPC_URLS').split(','),
  JSON_RPC_URLS: getStringEnv('JSON_RPC_URLS').split(','),
  JSON_RPC_URLS_ENHANCED: getStringEnv('JSON_RPC_URLS_ENHANCED').split(','),
  OPENSEA_API_KEY: getStringEnv('OPENSEA_API_KEY'),
  AUTO_COMPOUND_START_BLOCK: getStringEnv('AUTO_COMPOUND_START_BLOCK'),
  TIMELOCK_QUEUE_START_BLOCK: getStringEnv('TIMELOCK_QUEUE_START_BLOCK'),
  PARA_ACCOUNT_START_BLOCK: getStringEnv('PARA_ACCOUNT_START_BLOCK'),
  PARASPACE_EVENT_START_BLOCK: process.env.PARASPACE_EVENT_START_BLOCK,
  REDIS_PORT: getNumEnv('REDIS_PORT'),
  REDIS_HOST: getStringEnv('REDIS_HOST'),
  REDIS_DATABASE: getNumEnv('REDIS_DATABASE'),
  MAX_BLOCK_RANGE: maxBlockRange[networkEnv]
};
