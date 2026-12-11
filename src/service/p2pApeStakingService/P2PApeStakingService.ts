import { In, Not, MoreThan } from 'typeorm';
import map from 'lodash/map';
import { BigNumber } from 'ethers';
import BigNumberJs from 'bignumber.js';
import { POOL_ID_MAP } from 'paraspace-utilities-contract-helpers';
import { ERC721Symbol, CONTRACT_ADDRESS } from '@/config';
import { getSymbolByContractAddress } from '@/utils/contract';
import {
  P2PApeStakingListingEntity,
  P2PApeStakingStatus,
  P2PApeStakingType
} from '@/entity/P2PApeStakingListingEntity';
import logger from '@/logger';
import { ethereumProvider as paraSpaceProvider } from '@/getParaSpaceProvider';
import { getP2PSuppliedTokens } from '../suppliedTokensService';
import { tryRoundUpCapeBalance } from '@/utils/calculation';
import { getKeyValue } from '@/utils';
import { ListingViewEntity } from '@/entity/ListingViewEntity';

const markApeListingsToCancelled = async (token: string, tokenId: number, newOwner: string) => {
  logger.info(`nToken transfer event: start to find related p2p ape staking listings by:`, {
    token,
    tokenId
  });
  const listings = await P2PApeStakingListingEntity.findBy({
    token,
    tokenId,
    offerer: Not(newOwner),
    status: In([P2PApeStakingStatus.Ready, P2PApeStakingStatus.Matched])
  });
  if (listings.length === 0) return;

  const listingHashes = map(listings, 'listingHash');
  logger.info(
    `nToken transfer event: start to update related p2p ape staking listings to Cancelled with new owner`,
    {
      listingHashes,
      newOwner
    }
  );
  await P2PApeStakingListingEntity.update(
    {
      listingHash: In(listingHashes)
    },
    {
      status: P2PApeStakingStatus.Cancelled,
      offerer: newOwner
    }
  );
  logger.info(`nToken transfer event: finish updating related p2p ape staking listings`);
};

export const handleNTokenTransferEvent = async (args: any, token: string) => {
  const [from, to, tokenId] = args;
  logger.info(`nToken transfer event: start to filter matched transfer event...`);
  // 2 cases:
  // 1. buy from opensea or transfer directly: user A -> user B
  // 2. buy from paraspace: use A -> pool proxy, pool proxy -> user B
  if (to !== CONTRACT_ADDRESS.PoolProxy) {
    if (BigNumber.isBigNumber(tokenId)) {
      logger.info(`nToken transfer event: start to handle matched transfer event...`, {
        from,
        to,
        tokenId: tokenId.toNumber()
      });
      await markApeListingsToCancelled(token, tokenId.toNumber(), to);
    } else {
      throw new Error(`nToken transfer event: tokenId is not a BigNumber`);
    }
  }
};

const apeStakingSymbolMap = {
  [ERC721Symbol.BAYC]: {
    poolId: POOL_ID_MAP.BAYC,
    nTokenProvider: paraSpaceProvider.nBAYCContract,
    apeCoinAmount: 10094
  },
  [ERC721Symbol.MAYC]: {
    poolId: POOL_ID_MAP.MAYC,
    nTokenProvider: paraSpaceProvider.nMAYCContract,
    apeCoinAmount: 2042
  },
  [ERC721Symbol.BAKC]: {
    poolId: POOL_ID_MAP.BAKC,
    nTokenProvider: paraSpaceProvider.nBAKCContract,
    apeCoinAmount: 856
  }
};

export const stakingTypeToPoolNameMap: Record<number, keyof typeof apeStakingSymbolMap> = {
  0: ERC721Symbol.BAYC,
  1: ERC721Symbol.MAYC,
  2: ERC721Symbol.BAKC
};

const checkNftListedOnParaSpace = async ({
  identifierOrCriteria,
  contractAddress
}: {
  identifierOrCriteria: string;
  contractAddress: string;
}) => {
  const listing = await ListingViewEntity.findOneBy({
    identifierOrCriteria,
    contractAddress
  });
  return !!listing;
};

const checkApeListing = async (listing: any, balanceInPairingPool: any) => {
  logger.info('Invalid listing - Start checking listing pairingStatus');

  const { tokenId, stakingType, offerer, token } = listing;

  const symbol = getSymbolByContractAddress(token);
  const apeStakingSymbolInfo = getKeyValue(
    apeStakingSymbolMap,
    symbol as keyof typeof apeStakingSymbolMap
  );

  let isMainTokenPaired = false;
  if (stakingType === P2PApeStakingType.BAKCPairStaking && symbol !== ERC721Symbol.BAKC) {
    logger.info('Invalid listing - Start checking listing pairingStatus');
    const pairingStatus = await paraSpaceProvider.apeStakingContract.mainToBakc(
      apeStakingSymbolInfo.poolId,
      tokenId
    );
    isMainTokenPaired = pairingStatus.isPaired;
  }

  const isInP2P = balanceInPairingPool[symbol].includes(tokenId);

  const position = await paraSpaceProvider.apeStakingContract.nftPosition(
    apeStakingSymbolInfo.poolId,
    tokenId
  );
  const isStaked = position.stakedAmount.gt(0);
  // p2p pool BAKC staked

  const isAlreadyStaked =
    stakingType === P2PApeStakingType.BAKCPairStaking && symbol !== ERC721Symbol.BAKC
      ? isStaked && !isInP2P
      : isStaked;

  const realOwner = await apeStakingSymbolInfo.nTokenProvider.ownerOf(tokenId);
  const isNotOwnedByOfferer = realOwner !== offerer;
  logger.info('Invalid listing - End of checking listing Owner', {
    listing,
    isMainTokenPaired,
    isInP2P,
    isStaked,
    stakingType,
    isNotOwnedByOfferer,
    realOwner
  });

  logger.info('Invalid listing - Start checking listed paraSpace shop');
  const isListedOnParaSpaceShop = await checkNftListedOnParaSpace({
    identifierOrCriteria: tokenId,
    contractAddress: token
  });
  logger.info('Invalid listing - End of checking listed paraSpace shop', {
    token,
    tokenId,
    isListedOnParaSpaceShop
  });

  if (isMainTokenPaired || isAlreadyStaked || isNotOwnedByOfferer || isListedOnParaSpaceShop) {
    return false;
  }
  return true;
};

const checkApeCoinListing = async (listing: any) => {
  const { stakingType, offerer } = listing;

  const amount = apeStakingSymbolMap[stakingTypeToPoolNameMap[stakingType]].apeCoinAmount;
  const balance = await paraSpaceProvider.erc20Service.balanceOf({
    user: offerer,
    token: CONTRACT_ADDRESS.cAPE
  });

  const allowance = await paraSpaceProvider.erc20Service.getAllowance({
    user: offerer,
    token: CONTRACT_ADDRESS.cAPE,
    spender: CONTRACT_ADDRESS.P2PPairStaking
  });

  const insufficientAllowance = new BigNumberJs(allowance).lt(amount);

  const insufficientBalance = tryRoundUpCapeBalance(
    new BigNumberJs(balance.toString()).shiftedBy(-18)
  ).lt(amount);

  if (insufficientBalance || insufficientAllowance) {
    return false;
  }
  return true;
};

export const updateReadyApeListing = async () => {
  try {
    const balanceInPairingPool = await getP2PSuppliedTokens();
    logger.info('Invalid listing - Start get Ready listings');
    const readyApeListing = await P2PApeStakingListingEntity.findBy({
      token: In([CONTRACT_ADDRESS.BAKC, CONTRACT_ADDRESS.MAYC, CONTRACT_ADDRESS.BAYC]),
      endTime: MoreThan(Math.round(Date.now() / 1000)),
      status: P2PApeStakingStatus.Ready
    });
    const readyApeListingPendingData = (
      await Promise.all(
        readyApeListing.map(async listing => {
          if (await checkApeListing(listing, balanceInPairingPool)) return null;
          return listing;
        })
      )
    ).filter(i => !!i);
    logger.info('Invalid listing - Start End of checking Ready listings', {
      readyApeListingPendingData
    });

    await P2PApeStakingListingEntity.update(
      {
        listingHash: In(readyApeListingPendingData.map(i => i?.listingHash)),
        endTime: MoreThan(Math.round(Date.now() / 1000)),
        status: P2PApeStakingStatus.Ready
      },
      {
        status: P2PApeStakingStatus.Inactive
      }
    );
  } catch (error: any) {
    logger.error('Invalid listing error - Update invalid listings failed', { error });
  }
};

export const updateInactiveApeListing = async () => {
  try {
    const balanceInPairingPool = await getP2PSuppliedTokens();
    logger.info('Invalid listing - Start get Inactive listings');
    const inactiveApeListing = await P2PApeStakingListingEntity.findBy({
      token: In([CONTRACT_ADDRESS.BAKC, CONTRACT_ADDRESS.MAYC, CONTRACT_ADDRESS.BAYC]),
      endTime: MoreThan(Math.round(Date.now() / 1000)),
      status: P2PApeStakingStatus.Inactive
    });

    const inactiveApeListingPendingData = (
      await Promise.all(
        inactiveApeListing.map(async listing => {
          if (await checkApeListing(listing, balanceInPairingPool)) return listing;
          return null;
        })
      )
    ).filter(i => !!i);
    logger.info('Invalid listing - Start End of checking Inactive listings', {
      inactiveApeListingPendingData
    });

    await P2PApeStakingListingEntity.update(
      {
        listingHash: In(inactiveApeListingPendingData.map(i => i?.listingHash)),
        endTime: MoreThan(Math.round(Date.now() / 1000)),
        status: P2PApeStakingStatus.Inactive
      },
      {
        status: P2PApeStakingStatus.Ready
      }
    );
  } catch (error: any) {
    logger.error('Invalid listing error - Update invalid listings failed', { error });
  }
};

const generateApeCoinListing = (listings: any[]) => {
  return listings
    .map(i => ({
      ...i,
      symbol: getSymbolByContractAddress(i.token)
    }))
    .filter(i => !Object.keys(apeStakingSymbolMap).includes(i.symbol));
};

export const updateReadyApeCoinListing = async () => {
  try {
    logger.info('Invalid listing - Start get Ready ApeCoin listings');
    const readyApeCoinListing = generateApeCoinListing(
      await P2PApeStakingListingEntity.findBy({
        endTime: MoreThan(Math.round(Date.now() / 1000)),
        status: P2PApeStakingStatus.Ready
      })
    );

    const readyApeCoinListingPendingData = (
      await Promise.all(
        readyApeCoinListing.map(async (listing: any) => {
          if (await checkApeCoinListing(listing)) return null;
          return listing;
        })
      )
    ).filter(i => !!i);

    logger.info('Invalid listing - Start End of checking Ready ApeCoin listings', {
      readyApeCoinListingPendingData
    });

    await P2PApeStakingListingEntity.update(
      {
        listingHash: In(readyApeCoinListingPendingData.map(i => i.listingHash)),
        endTime: MoreThan(Math.round(Date.now() / 1000)),
        status: P2PApeStakingStatus.Ready
      },
      {
        status: P2PApeStakingStatus.Inactive
      }
    );
  } catch (error: any) {
    logger.error('Invalid listing error - Update invalid ApeCoin listings failed', { error });
  }
};

export const updateInactiveApeCoinListing = async () => {
  try {
    logger.info('Invalid listing - Start get Inactive ApeCoin listings');
    const inactiveApeCoinListing = generateApeCoinListing(
      await P2PApeStakingListingEntity.findBy({
        endTime: MoreThan(Math.round(Date.now() / 1000)),
        status: P2PApeStakingStatus.Inactive
      })
    );

    const inactiveApeCoinListingPendingData = (
      await Promise.all(
        inactiveApeCoinListing.map(async (listing: any) => {
          if (await checkApeCoinListing(listing)) return listing;
          return null;
        })
      )
    ).filter(i => !!i);
    logger.info('Invalid listing - Start End of checking Inactive listings', {
      inactiveApeCoinListingPendingData
    });

    await P2PApeStakingListingEntity.update(
      {
        listingHash: In(inactiveApeCoinListingPendingData.map(i => i.listingHash)),
        endTime: MoreThan(Math.round(Date.now() / 1000)),
        status: P2PApeStakingStatus.Inactive
      },
      {
        status: P2PApeStakingStatus.Ready
      }
    );
  } catch (error: any) {
    logger.error('Invalid listing error - Update invalid ApeCoin listings failed', { error });
  }
};
