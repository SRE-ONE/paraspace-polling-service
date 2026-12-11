/* eslint-disable no-await-in-loop */
import { ethers } from 'ethers';
import logger from '@/logger';
import { sleep } from '@/utils';
import { Metrics, putMetricData } from '@/aws/cloudwatch';

export type FallbackProviderConfig = {
  fallbackTimeout?: number;
  maxRetryTime?: number;
};

export class JsonRpcFallbackProvider extends ethers.providers.StaticJsonRpcProvider {
  public rpcs: string[];

  private maxRetryTime: number;

  private fallbackTimeout: number;

  constructor(rpcs: string[], config?: FallbackProviderConfig) {
    super(rpcs[0]);
    this.rpcs = rpcs;
    this.maxRetryTime = config?.maxRetryTime || rpcs.length * 5;
    this.fallbackTimeout = config?.fallbackTimeout || 500;
  }

  randomRpc(): string {
    const index = Math.floor(Math.random() * this.rpcs.length);
    const url = this.rpcs[index];
    // logger.info(`Random new rpc: ${url}`);
    return url;
  }

  // Reimplement the send method, so we can control the concurrency
  async send(method: string, params: Array<any>): Promise<any> {
    let retryTime = this.maxRetryTime;
    let url: string = '';
    while (retryTime > 0) {
      try {
        url = this.randomRpc();
        const provider = new ethers.providers.StaticJsonRpcProvider(url);
        return await provider.send(method, params);
      } catch (err) {
        logger.error(`Met rpc call error: ${url}, ${err}`);
        await putMetricData(Metrics.RPCError, 1);
        await sleep(this.fallbackTimeout);
        retryTime -= 1;
      }
    }
    throw Error('rpc call retry too many times...');
  }
}
