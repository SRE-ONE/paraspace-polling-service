import { ethers } from 'ethers';
import { DeploylessViewerClient } from 'deployless-view';
import { uniq, get, some } from 'lodash';
import logger from '@/logger';
import { env, CONTRACT_ADDRESS, ERC721Symbol, isProduction } from '@/config';
import { ListingViewEntity } from '@/entity/ListingViewEntity';
import { putMetricData, Metrics } from '@/aws/cloudwatch';
import { PollerConfig, createPoller } from '@/utils';
import { hsetCache } from '@/loaders/ioredis';

let deploylessViewerClient: DeploylessViewerClient | null;
const getDeploylessViewerClient = () => {
  if (deploylessViewerClient) {
    return deploylessViewerClient;
  }
  const provider = new ethers.providers.JsonRpcProvider(env.JSON_RPC_URL);
  // @ts-ignore
  deploylessViewerClient = new DeploylessViewerClient(provider);
  return deploylessViewerClient;
};

interface TokenInfo {
  symbol: ERC721Symbol | string;
  address: string;
  nTokenAddress: string;
  nftType: number;
}

const TOKEN_INFOS: TokenInfo[] = [
  {
    symbol: ERC721Symbol.BAYC,
    nftType: 1,
    address: CONTRACT_ADDRESS.BAYC,
    nTokenAddress: CONTRACT_ADDRESS.nBAYC
  },
  {
    symbol: ERC721Symbol.MAYC,
    nftType: 1,
    address: CONTRACT_ADDRESS.MAYC,
    nTokenAddress: CONTRACT_ADDRESS.nMAYC
  },
  {
    symbol: ERC721Symbol.BAKC,
    nftType: 1,
    address: CONTRACT_ADDRESS.BAKC,
    nTokenAddress: CONTRACT_ADDRESS.nBAKC
  },
  {
    symbol: ERC721Symbol.CRYPTOPUNKS,
    nftType: 1,
    address: CONTRACT_ADDRESS.WPUNKS,
    nTokenAddress: CONTRACT_ADDRESS.nWPUNKS
  },
  {
    symbol: ERC721Symbol.DOODLE,
    nftType: 1,
    address: CONTRACT_ADDRESS.DOODLE,
    nTokenAddress: CONTRACT_ADDRESS.nDOODLE
  },
  {
    symbol: ERC721Symbol.AZUKI,
    nftType: 1,
    address: CONTRACT_ADDRESS.AZUKI,
    nTokenAddress: CONTRACT_ADDRESS.nAZUKI
  },
  {
    symbol: 'MEEBITS',
    nftType: 1,
    address: CONTRACT_ADDRESS.MEEBITS,
    nTokenAddress: CONTRACT_ADDRESS['n⚇']
  },
  {
    symbol: ERC721Symbol.CLONEX,
    nftType: 1,
    address: CONTRACT_ADDRESS.CLONEX,
    nTokenAddress: CONTRACT_ADDRESS.nCloneX
  },
  {
    symbol: ERC721Symbol.MOONBIRD,
    nftType: 3,
    address: CONTRACT_ADDRESS.MOONBIRD,
    nTokenAddress: CONTRACT_ADDRESS.nMOONBIRD
  },
  {
    symbol: ERC721Symbol.OTHERDEED,
    nftType: 1,
    address: CONTRACT_ADDRESS.OTHR,
    nTokenAddress: CONTRACT_ADDRESS.nOTHR
  },
  {
    symbol: ERC721Symbol.UNISWAP_LP,
    nftType: 1,
    address: CONTRACT_ADDRESS['UNI-V3-POS'],
    nTokenAddress: CONTRACT_ADDRESS['nUNI-V3-POS']
  },
  {
    symbol: ERC721Symbol.SEWER,
    nftType: 1,
    address: CONTRACT_ADDRESS.SEWER,
    nTokenAddress: isProduction
      ? get(CONTRACT_ADDRESS, 'nSEWER') ?? ''
      : get(CONTRACT_ADDRESS, 'nSewerPass') ?? ''
  },
  {
    symbol: ERC721Symbol.PPG,
    nftType: 1,
    address: CONTRACT_ADDRESS.PPG,
    nTokenAddress: CONTRACT_ADDRESS.nPPG
  },
  {
    symbol: ERC721Symbol.SF_VLDR,
    nftType: 1,
    address: CONTRACT_ADDRESS['SF-VLDR'],
    nTokenAddress: CONTRACT_ADDRESS.nSFVLDR
  },
  {
    symbol: ERC721Symbol.BEANZ,
    nftType: 3,
    address: CONTRACT_ADDRESS.BEANZ,
    nTokenAddress: CONTRACT_ADDRESS.nBEANZ
  },
  {
    symbol: ERC721Symbol.DEGODS,
    nftType: 3,
    address: CONTRACT_ADDRESS.DEGODS,
    nTokenAddress: CONTRACT_ADDRESS.nDEGODS
  },
  {
    symbol: ERC721Symbol.EXP,
    nftType: 3,
    address: CONTRACT_ADDRESS.EXP,
    nTokenAddress: CONTRACT_ADDRESS.nEXP
  },
  {
    symbol: ERC721Symbol.VSL,
    nftType: 3,
    address: CONTRACT_ADDRESS.VSL,
    nTokenAddress: CONTRACT_ADDRESS.nVSL
  },
  {
    symbol: ERC721Symbol.KODA,
    nftType: 3,
    address: CONTRACT_ADDRESS.KODA,
    nTokenAddress: CONTRACT_ADDRESS.nKODA
  },
  {
    symbol: ERC721Symbol.BLOCKS,
    nftType: 1,
    address: CONTRACT_ADDRESS.BLOCKS,
    nTokenAddress: CONTRACT_ADDRESS.nBLOCKS
  },
  {
    symbol: ERC721Symbol.HV_MTL,
    nftType: 3,
    address: CONTRACT_ADDRESS['HV-MTL'],
    nTokenAddress: CONTRACT_ADDRESS.nHVMTL
  },
  {
    symbol: ERC721Symbol.ELEM,
    nftType: 3,
    address: CONTRACT_ADDRESS.ELEM,
    nTokenAddress: CONTRACT_ADDRESS.nELEM
  },
  {
    symbol: ERC721Symbol.MBEAN,
    nftType: 3,
    address: CONTRACT_ADDRESS.MBEAN,
    nTokenAddress: CONTRACT_ADDRESS.nMBEAN
  },
  {
    symbol: ERC721Symbol.GHOST,
    nftType: 1,
    address: CONTRACT_ADDRESS.GHOST,
    nTokenAddress: CONTRACT_ADDRESS.nGHOST
  }
];

// NOTE: keep symbol in upper case
const NotUseTotalSupplyAsMaxIdTokens = [
  ERC721Symbol.KODA,
  ERC721Symbol.EXP,
  ERC721Symbol.VSL,
  ERC721Symbol.DEGODS,
  ERC721Symbol.ELEM,
  ERC721Symbol.MBEAN
];

function useTotalSupplyAsMaxId(symbol: ERC721Symbol | string): boolean {
  // The `totalSupply` of the following NFTs is not their max token id.
  return !NotUseTotalSupplyAsMaxIdTokens.includes(symbol as ERC721Symbol);
}

function getViewerStep(symbol: ERC721Symbol | string): number {
  return NotUseTotalSupplyAsMaxIdTokens.includes(symbol as ERC721Symbol) ? 10000 : 500;
}

const getSuppliedTokensByCollection = async (tokenInfo: TokenInfo) => {
  const { symbol, address, nTokenAddress, nftType } = tokenInfo;
  const rawData = await getDeploylessViewerClient().getAllTokensByOwner(
    nTokenAddress,
    address,
    nftType,
    getViewerStep(symbol),
    useTotalSupplyAsMaxId(symbol)
  );

  return {
    ...tokenInfo,
    tokenIds: uniq(rawData.tokenInfos)
  };
};

export const getP2PSuppliedTokens = async () => {
  logger.info('Start get balanceInPairingPool');
  const [baycRawData, maycRawData, bakcRawdata] = await Promise.all([
    getDeploylessViewerClient().getAllTokensByOwner(
      CONTRACT_ADDRESS.P2PPairStaking,
      CONTRACT_ADDRESS[ERC721Symbol.BAYC],
      1
    ),
    getDeploylessViewerClient().getAllTokensByOwner(
      CONTRACT_ADDRESS.P2PPairStaking,
      CONTRACT_ADDRESS[ERC721Symbol.MAYC],
      1
    ),
    getDeploylessViewerClient().getAllTokensByOwner(
      CONTRACT_ADDRESS.P2PPairStaking,
      CONTRACT_ADDRESS[ERC721Symbol.BAKC],
      1
    )
  ]);
  logger.info('Get balanceInPairingPool successful');
  return {
    [ERC721Symbol.BAYC]: uniq(baycRawData.tokenInfos),
    [ERC721Symbol.MAYC]: uniq(maycRawData.tokenInfos),
    [ERC721Symbol.BAKC]: uniq(bakcRawdata.tokenInfos)
  };
};

const filterTokenIds = (contractAddress: string, tokenIds: any[], listings: any[]) => {
  const isExisted = (tokenId: any) =>
    some(
      listings,
      listing =>
        listing.contract_address === contractAddress && listing.identifier_or_criteria === tokenId
    );
  return tokenIds.filter(tokenId => !isExisted(tokenId));
};

const transformSuppliedTokens = (lendingTokens: any[], p2pStakingTokens: any, listings: any[]) => {
  let suppliedTokens = {};
  lendingTokens.forEach(item => {
    let finalTokenIds = item.tokenIds;
    if (
      item.symbol === ERC721Symbol.BAYC ||
      item.symbol === ERC721Symbol.MAYC ||
      item.symbol === ERC721Symbol.BAKC
    ) {
      finalTokenIds = uniq([...finalTokenIds, ...p2pStakingTokens[item.symbol]]);
    }
    suppliedTokens = {
      ...suppliedTokens,
      [item.symbol]: filterTokenIds(item.address, finalTokenIds, listings)
    };
  });
  return suppliedTokens;
};

const SUPPLIED_TOKENS_KEY = 'SuppliedTokens';
const storeSuppliedTokens = async () => {
  try {
    logger.info(`Starting getting p2p staking supplied tokens...`);
    const p2pStakingTokens = await getP2PSuppliedTokens();

    logger.info(`Starting getting tokens with listings...`);
    const listings = await ListingViewEntity.createQueryBuilder('view_listing')
      .distinctOn(['contract_address', 'identifier_or_criteria'])
      .select(['contract_address', 'identifier_or_criteria'])
      .getRawMany();

    logger.info(`Starting getting supplied tokens...`);
    const lendingTokens = await TOKEN_INFOS.reduce(async (promise: Promise<any[]>, token) => {
      const suppliedTokens = await promise;
      try {
        logger.info(`Starting get supplied tokens for token ${token.symbol}...`);
        const result = await getSuppliedTokensByCollection(token);
        return [...suppliedTokens, result];
      } catch (error) {
        logger.error(`Getting supplied tokens for token ${token.symbol} failed`, {
          error
        });
        await putMetricData(Metrics.SuppliedTokensError, 1);
        return suppliedTokens;
      }
    }, Promise.resolve([]));

    logger.info(`Starting filtering and transforming supplied tokens...`);
    const finalSuppliedTokens = transformSuppliedTokens(lendingTokens, p2pStakingTokens, listings);
    logger.info(`Finishing filtering and transforming supplied tokens...`, { finalSuppliedTokens });

    logger.info(`Starting setting data to redis...`, {
      key: SUPPLIED_TOKENS_KEY
    });
    await hsetCache(SUPPLIED_TOKENS_KEY, finalSuppliedTokens);
    logger.info(`Finish setting data to redis...`);
  } catch (error) {
    logger.error('Supplied tokens polling: get supplied tokens failed', {
      error
    });
    await putMetricData(Metrics.SuppliedTokensError, 1);
  }
};

const storeSuppliedTokensPollerConfig: PollerConfig<void> = {
  pollingFn: async () => {
    logger.info('Start storing supplied tokens.');
    await storeSuppliedTokens();
    logger.info('Completed storing supplied tokens.');
  },
  name: 'Store Supplied Tokens',
  interval: 30 * 60 * 1000
};

export default createPoller(storeSuppliedTokensPollerConfig);
