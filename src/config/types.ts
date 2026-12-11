import { Event } from 'ethers';
import { EventData } from '@/entity/OpenseaEventEntity';

export type EventProcess = {
  platform: string;
  eventType: string;
  blockNumber?: number;
  eventId?: number;
};

export enum PROCESSED_RESULT_STATUS {
  UNPROCESSED = 'unprocessed',
  FAILED_REQUEST_ERR = 'failed-requestErr',
  SUCCESSFUL = 'successful',
  FAILED = 'failed'
}

export enum PLATFORM {
  PARASPACE = 'PARASPACE',
  OPENSEA = 'OPENSEA'
}

type EventProps = {
  eventType: string;
  processedResult: string;
  processedTimes: number;
};

export type OpenseaEvent = EventProps & {
  contractAddress: string;
  identifierOrCriteria: string;
  eventData: EventData;
};

export type ParaSpaceEvent = EventProps & {
  eventId: string;
  eventData: Event;
  blockNumber: number;
};

export enum ERC20TokenSymbol {
  APE = 'APE',
  WETH = 'WETH',
  DAI = 'DAI',
  USDC = 'USDC',
  USDT = 'USDT'
}

export enum NodeEnv {
  Dev = 'development',
  Prod = 'production'
}

export enum NetworkName {
  Ethereum = 'ethereum',
  Arbitrum = 'arbitrum',
  Polygon = 'polygon',
  Moonbeam = 'moonbeam',
  Zksync = 'zksync',
  Parallel = 'parallel',
  ParallelL3 = 'parallelL3'
}

export enum ServerEnv {
  Production = 'prod',
  Staging = 'staging',
  Development = 'dev'
}

export enum Version {
  Version1 = 1,
  Version2 = 2
}
