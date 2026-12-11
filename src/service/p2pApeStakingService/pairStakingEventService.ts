import { Event } from 'ethers';
import { In, LessThan, Not } from 'typeorm';
import { mapValues, map, uniq, find, chain } from 'lodash';
import logger from '@/logger';
import {
  P2PApeStakingListingEntity,
  P2PApeStakingStatus,
  P2PApeStakingType
} from '@/entity/P2PApeStakingListingEntity';
import { ethereumProvider as paraSpaceProvider } from '@/getParaSpaceProvider';
import { P2PApeStakingListingMatchedEntity } from '@/entity/P2PApeStakingListingMatchedEntity';
import { transformEventArgs } from '@/utils/ethersEvent';
import { CONTRACT_ADDRESS, env, Version } from '@/config';
import { contractServiceJsonInstance1 } from '@/instance';

export type InputCreateListing = {
  endTime: number;
  listingHash?: string;
  offerer: string;
  r: string;
  s: string;
  share: number;
  stakingType: number;
  startTime: number;
  token: string;
  tokenId: number;
  v: number;
};

type InputMatchListings = {
  apeCoinListing: InputCreateListing;
  apeListing: InputCreateListing;
  bakcListing?: InputCreateListing;
};

const getP2PApeStakingListingEntity = ({
  hash,
  status,
  listing
}: {
  hash: string;
  status: P2PApeStakingStatus;
  listing: InputCreateListing;
}) => {
  const entity = new P2PApeStakingListingEntity();
  entity.listingHash = hash;
  entity.status = status;
  entity.token = listing.token;
  entity.tokenId = listing.tokenId;
  entity.stakingType = listing.stakingType;
  entity.share = listing.share;
  entity.offerer = listing.offerer;
  entity.v = listing.v;
  entity.r = listing.r;
  entity.s = listing.s;
  entity.startTime = listing.startTime;
  entity.endTime = listing.endTime;
  return entity;
};

export const createMatchedRecord = async (
  blockHeight: string,
  matchedHash: string,
  stakingType: P2PApeStakingType,
  listings: P2PApeStakingListingEntity[]
) => {
  const apeListing = find(listings, listing =>
    [CONTRACT_ADDRESS.BAYC, CONTRACT_ADDRESS.MAYC].includes(listing.token)
  );
  const apeCoinListing = find(
    listings,
    listing =>
      ![CONTRACT_ADDRESS.BAYC, CONTRACT_ADDRESS.MAYC, CONTRACT_ADDRESS.BAKC].includes(
        listing.token
      ) && listing.tokenId === 0
  );
  const bakcListing = find(listings, listing => listing.token === CONTRACT_ADDRESS.BAKC);

  const entity = new P2PApeStakingListingMatchedEntity();
  entity.blockHeight = blockHeight;
  entity.matchedHash = matchedHash;
  entity.apeListingHash = apeListing?.listingHash ?? '';
  entity.apeCoinListingHash = apeCoinListing?.listingHash ?? '';
  if (bakcListing?.listingHash) {
    entity.bakcListingHash = bakcListing.listingHash;
  }
  entity.stakingType = stakingType;
  entity.status = P2PApeStakingStatus.Matched;
  await P2PApeStakingListingMatchedEntity.save(entity);
};

export const updateListingsStatusToMatched = async (listings: P2PApeStakingListingEntity[]) => {
  await P2PApeStakingListingEntity.update(
    { listingHash: In(map(listings, 'listingHash')) },
    { status: P2PApeStakingStatus.Matched }
  );
};

export const markRelatedApeListingsToInactive = async (
  matchedListings: InputMatchListings,
  listingHashes: string[]
) => {
  const { apeListing, bakcListing } = matchedListings;
  await P2PApeStakingListingEntity.update(
    {
      listingHash: Not(In(listingHashes)),
      token: In([apeListing.token, bakcListing?.token]),
      tokenId: In([apeListing.tokenId, bakcListing?.tokenId]),
      stakingType: apeListing.stakingType,
      status: P2PApeStakingStatus.Ready
    },
    { status: P2PApeStakingStatus.Inactive }
  );
};

enum PAIR_STAKING_METHOD {
  matchPairStakingList = 'matchPairStakingList',
  matchBAKCPairStakingList = 'matchBAKCPairStakingList'
}

const getMatchedMethodList = async (): Promise<{ methodName: string; methodId: string }[]> => {
  const pairMethodNameList = [
    PAIR_STAKING_METHOD.matchPairStakingList,
    PAIR_STAKING_METHOD.matchBAKCPairStakingList
  ];
  const pairMethodIdList = await Promise.all(
    pairMethodNameList.map(item => paraSpaceProvider.p2pStakingContract.interface.getSighash(item))
  );
  return pairMethodNameList.map((item, index) => ({
    methodName: item,
    methodId: pairMethodIdList[index]
  }));
};

type FormattedMatchedListings = {
  apeListing: InputCreateListing;
  apeCoinListing: InputCreateListing;
  bakcListing?: InputCreateListing;
};

const formateP2PListingMap = (pairMethodInput: any): FormattedMatchedListings => {
  const p2pPairStakingService = paraSpaceProvider.p2pStakingService;
  const { apeOrder, apeCoinOrder, bakcOrder } = transformEventArgs(pairMethodInput);
  const p2pListingMap = bakcOrder
    ? { apeListing: apeOrder, apeCoinListing: apeCoinOrder, bakcListing: bakcOrder }
    : { apeListing: apeOrder, apeCoinListing: apeCoinOrder };

  return mapValues(
    p2pListingMap,
    ({ stakingType, offerer, token, tokenId, startTime, share, endTime, v, r, s }) => {
      const listing = {
        stakingType,
        offerer,
        token,
        tokenId,
        startTime: Number(startTime),
        share,
        endTime: Number(endTime),
        v,
        r,
        s
      };
      const listingHash = p2pPairStakingService.getListingOrderHash(listing);
      return {
        listingHash,
        ...listing
      } as InputCreateListing;
    }
  );
};

const saveP2PListingsAndCreateMatchedRecord = async (
  rawP2PListings: any,
  matchedHash: string,
  blockNumber: number
) => {
  const transformP2PListingsMap: FormattedMatchedListings = formateP2PListingMap(rawP2PListings);
  const matchedListings: P2PApeStakingListingEntity[] = chain(transformP2PListingsMap)
    .map(item => {
      if (item) {
        return getP2PApeStakingListingEntity({
          hash: item.listingHash ?? '',
          status: P2PApeStakingStatus.Matched,
          listing: item
        });
      }
      return null;
    })
    .filter(item => item !== null)
    .value() as P2PApeStakingListingEntity[];

  const { stakingType } = matchedListings[0];
  await createMatchedRecord(String(blockNumber), matchedHash, stakingType, matchedListings);
  const matchedInsertedListings = await P2PApeStakingListingEntity.save(matchedListings);
  await markRelatedApeListingsToInactive(
    transformP2PListingsMap,
    matchedListings.map(item => item.listingHash)
  );

  const p2pPairStakingService = paraSpaceProvider.p2pStakingService;
  const isMatching = await p2pPairStakingService.isOrderMatched(matchedHash);
  if (!isMatching) {
    logger.info(`MatchedListing has been cancelled. matchedHash: ${matchedHash}, so update db...`);
    await P2PApeStakingListingMatchedEntity.update(
      {
        matchedHash,
        blockHeight: String(blockNumber)
      },
      {
        status: P2PApeStakingStatus.Cancelled
      }
    );
    await P2PApeStakingListingEntity.update(
      {
        listingHash: In(map(matchedInsertedListings, 'listingHash')),
        status: P2PApeStakingStatus.Matched
      },
      { status: P2PApeStakingStatus.Ready }
    );
  }
};

const pairStakingMatchedEOAHandle = async (event: Event) => {
  const { transactionHash, data: matchedHash, blockNumber } = event;
  logger.info('Starting handle p2p staking matched event', {
    matchedHash,
    blockNumber
  });
  const transactionData = (await paraSpaceProvider.provider.getTransaction(transactionHash)).data;

  const pairMethodList = await getMatchedMethodList();
  const pairMethodName = pairMethodList.find(({ methodId }) =>
    transactionData.startsWith(methodId)
  )?.methodName;
  const rawP2PListings = paraSpaceProvider.p2pStakingContract.interface.decodeFunctionData(
    pairMethodName ?? '',
    transactionData
  );

  await saveP2PListingsAndCreateMatchedRecord(rawP2PListings, matchedHash, blockNumber);
};

const pairStakingMatchedAAHandle = async (event: Event) => {
  const { transactionHash, blockNumber, data: matchedHash } = event;
  logger.info('Starting handle p2p staking matched event for AA account', {
    matchedHash,
    blockNumber
  });
  const transactionData = (await paraSpaceProvider.provider.getTransaction(transactionHash)).data;
  const { p2pStakingContract } = paraSpaceProvider;
  const { AAAccount } = contractServiceJsonInstance1.getContractServiceMap();
  const executeBatchData = AAAccount!.interface.decodeFunctionData('executeBatch', transactionData);
  const pairMethodList = await getMatchedMethodList();

  const multipleHandlers = map(executeBatchData.func, (item, index) => {
    if (executeBatchData.dest[index] !== CONTRACT_ADDRESS.P2PPairStaking) {
      return Promise.resolve();
    }

    const pairMethodName = pairMethodList.find(({ methodId }) =>
      item.startsWith(methodId)
    )?.methodName;

    const rawP2PListings = p2pStakingContract!.interface.decodeFunctionData(
      pairMethodName ?? '',
      item
    );
    return saveP2PListingsAndCreateMatchedRecord(rawP2PListings, matchedHash, blockNumber);
  });

  await Promise.all(multipleHandlers);
};

export const pairStakingMatchedHandle = async (event: Event) => {
  if (env.VERSION === Version.Version1) {
    await pairStakingMatchedEOAHandle(event);
  }
  await pairStakingMatchedAAHandle(event);
};

export const pairStakingBreakUpHandle = async (event: Event) => {
  const { blockNumber: blockHeight, data: matchedHash } = event;
  const matchedPositions = await P2PApeStakingListingMatchedEntity.find({
    where: {
      matchedHash,
      blockHeight: LessThan(String(blockHeight)),
      status: P2PApeStakingStatus.Matched
    }
  });

  if (matchedPositions.length === 0) return;

  const listingHashSet = uniq([
    ...matchedPositions.map(i => i.apeCoinListingHash),
    ...matchedPositions.map(i => i.apeListingHash),
    ...matchedPositions.filter(i => i.bakcListingHash).map(i => i.bakcListingHash)
  ]);

  await Promise.all([
    ...matchedPositions.map(i =>
      P2PApeStakingListingMatchedEntity.update(
        { matchedHash, blockHeight: i.blockHeight },
        {
          status: P2PApeStakingStatus.Cancelled
        }
      )
    ),
    P2PApeStakingListingEntity.update(
      {
        listingHash: In(listingHashSet),
        status: P2PApeStakingStatus.Matched
      },
      { status: P2PApeStakingStatus.Ready }
    )
  ]);
};
