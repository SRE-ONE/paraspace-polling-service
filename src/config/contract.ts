import { development, production, staging } from 'paraspace-configs-v1';
import {
  development as developmentV2,
  production as productionV2,
  staging as stagingV2,
  Network,
  NETWORK_NAME_MAP
} from 'paraspace-configs-v2';

import { GeneratedConfig as GeneratedConfigV1 } from 'paraspace-configs-v1/lib/production/generatedConfig';
import { GeneratedConfig as GeneratedConfigV2 } from 'paraspace-configs-v2/lib/production/generatedConfig';
import { NetworkName, ServerEnv, Version } from './types';
import { env } from './env';

const NETWORK_AND_SERVER_ENV_TO_CHAIN_ID: Record<NetworkName, Record<ServerEnv, Network>> = {
  [NetworkName.Ethereum]: {
    [ServerEnv.Production]: Network.MAINNET,
    [ServerEnv.Staging]: Network.GOERLI,
    [ServerEnv.Development]: Network.GOERLI
  },
  [NetworkName.Arbitrum]: {
    [ServerEnv.Production]: Network.ARBITRUM_ONE,
    [ServerEnv.Staging]: Network.ARBITRUM_GOERLI,
    [ServerEnv.Development]: Network.ARBITRUM_GOERLI
  },
  [NetworkName.Polygon]: {
    [ServerEnv.Production]: Network.POLYGON_MAINNET,
    [ServerEnv.Staging]: Network.POLYGON_MUMBAI,
    [ServerEnv.Development]: Network.POLYGON_MUMBAI
  },
  [NetworkName.Moonbeam]: {
    [ServerEnv.Production]: Network.MOONBEAM,
    [ServerEnv.Staging]: Network.MOONBASE_ALPHA,
    [ServerEnv.Development]: Network.MOONBASE_ALPHA
  },
  [NetworkName.Zksync]: {
    [ServerEnv.Production]: Network.ZKSYNC_ERA,
    [ServerEnv.Staging]: Network.ZKSYNC_GOERLI,
    [ServerEnv.Development]: Network.ZKSYNC_GOERLI
  },
  [NetworkName.Parallel]: {
    [ServerEnv.Production]: Network.PARALLEL_TESTNET, // update later
    [ServerEnv.Staging]: Network.PARALLEL_TESTNET,
    [ServerEnv.Development]: Network.PARALLEL_TESTNET
  },
  [NetworkName.ParallelL3]: {
    [ServerEnv.Production]: Network.PARALLEL_L3_TESTNET, // update later
    [ServerEnv.Staging]: Network.PARALLEL_L3_TESTNET,
    [ServerEnv.Development]: Network.PARALLEL_L3_TESTNET
  }
};

interface ConfigsMap {
  [ServerEnv.Development]: GeneratedConfigV1 | GeneratedConfigV2;
  [ServerEnv.Staging]: GeneratedConfigV1 | GeneratedConfigV2;
  [ServerEnv.Production]: GeneratedConfigV1 | GeneratedConfigV2;
}

const GENERATED_CONFIGS_MAP: Record<Version, ConfigsMap> = {
  [Version.Version1]: {
    [ServerEnv.Development]: development,
    [ServerEnv.Staging]: staging,
    [ServerEnv.Production]: production
  },
  [Version.Version2]: {
    [ServerEnv.Development]: developmentV2,
    [ServerEnv.Staging]: stagingV2,
    [ServerEnv.Production]: productionV2
  }
};
const serverEnv: ServerEnv = env.SERVER_ENV;
const network: NetworkName = env.NETWORK;
const version: Version = env.VERSION;

export const contractsConfig = GENERATED_CONFIGS_MAP[version][serverEnv];
export const currentChainId = NETWORK_AND_SERVER_ENV_TO_CHAIN_ID[network][serverEnv];
export const currentChain: string = NETWORK_NAME_MAP[currentChainId];
export const CONTRACT_ADDRESS = contractsConfig.contracts[currentChainId];
export const NFT_DETAILS = contractsConfig.nft[currentChainId];

export {
  NFTConfig,
  NETWORK_NAME_MAP,
  ERC721Symbol,
  ERC721SymbolValue,
  NFTEnumerableType,
  CollectionConfig,
  OpenSeaConfig,
  Network
} from 'paraspace-configs-v2';
