import { NetworkName } from './types';

export const maxBlockRange = {
  [NetworkName.Ethereum]: 1000,
  [NetworkName.Arbitrum]: 10000,
  [NetworkName.Polygon]: 3000,
  [NetworkName.Moonbeam]: 3000,
  [NetworkName.Zksync]: 800,
  [NetworkName.Parallel]: 1000,
  [NetworkName.ParallelL3]: 1000
};
