import { flatten, groupBy, map, orderBy } from 'lodash';
import { DeleteResult, In } from 'typeorm';
import { ListingEntity } from '@/entity/ListingEntity';
import {
  ContractAddressAndTokenIds,
  FulfillmentData,
  Listing,
  OpenseaListings,
  OpenseaOrder
} from './types';
import { Metrics, putMetricData } from '@/aws/cloudwatch';
import logger from '@/logger';
import { getData } from './utils/getData';
import {
  BASE_SYMBOL,
  CHAIN_NAME,
  DEFAULT_FULFILLER_ADDRESS,
  LISTING_ENDPOINT,
  MAX_LIST_COUNT,
  OPENSEA_BASE_URL_V2,
  PLATFORM_OPENSEA,
  REQUEST_WAIT_TIME
} from './constants';
import { getSymbolByContractAddress } from '@/utils/contract';
import { currentChainId } from '@/config';
import { getProtocolContract, getProtocolVersion } from './utils/protocol';
import { sleep } from '@/utils/poller';

export const deleteOpenseaListingsByAssets = async (
  contractAddressAndTokenId: ContractAddressAndTokenIds
): Promise<DeleteResult | null> => {
  try {
    logger.info(
      'deleteOpenseaListingsByAssets',
      contractAddressAndTokenId.tokenIds,
      contractAddressAndTokenId.contractAddress
    );
    return ListingEntity.delete({
      identifierOrCriteria: In(contractAddressAndTokenId.tokenIds),
      contractAddress: contractAddressAndTokenId.contractAddress
    });
  } catch (e) {
    logger.error('Error while deleting Opensea listings by assets', e);
    await putMetricData(Metrics.PostgresError, 1);
    return null;
  }
};

const deleteTarget: ContractAddressAndTokenIds = {
  contractAddress: '',
  tokenIds: []
};

const clearDeleteTarget = () => {
  deleteTarget.contractAddress = '';
  deleteTarget.tokenIds = [];
};

export const saveListings = async (listings: Listing[]): Promise<ListingEntity[]> =>
  // https://stackoverflow.com/questions/59087179/how-update-entity-if-exist-or-create-if-not-exist-entity
  // the problem here is `.save` only check id field to decide insert (entity not exist) or update (already exist)
  {
    try {
      logger.info('saveListings', listings);
      const listingEntities = listings.map(listing => ListingEntity.create<ListingEntity>(listing));
      await ListingEntity.upsert(listingEntities, ['orderHash']);
      return listingEntities;
    } catch (e) {
      logger.error('Error while saving listings', e);
      await putMetricData(Metrics.PostgresError, 1);
      return [];
    }
  };

export const updateListingsInDB = async (listings: Listing[]): Promise<ListingEntity[]> => {
  await deleteOpenseaListingsByAssets(deleteTarget);
  clearDeleteTarget();
  return saveListings(listings);
};

const getListingsRequestUrl = (tokenIds: string, contractAddress: string): string =>
  `${LISTING_ENDPOINT}?asset_contract_address=${contractAddress}&limit=${MAX_LIST_COUNT}&${tokenIds}`;

const isFilterListing = (listing: OpenseaOrder): boolean => {
  if (listing.protocol_data.parameters.offer.length !== 1) return true;
  if (listing.protocol_data.parameters.offer[0].identifierOrCriteria === '0') return true;
  if (
    listing.protocol_data.parameters.consideration.some(item => item.startAmount !== item.endAmount)
  )
    return true;
  if (listing.cancelled || listing.finalized) return true;
  if (listing.order_type !== 'basic') return true;
  return false;
};

const getListingSignature = async (hash: string, protocolAddress: string) => {
  const data = {
    listing: {
      hash,
      chain: CHAIN_NAME,
      protocol_address: protocolAddress
    },
    fulfiller: {
      address: DEFAULT_FULFILLER_ADDRESS
    }
  };

  await sleep(REQUEST_WAIT_TIME);
  const result = await getData<FulfillmentData>(
    `${OPENSEA_BASE_URL_V2}/listings/fulfillment_data`,
    {
      data,
      method: 'POST'
    }
  );

  return result.fulfillment_data.orders[0].signature;
};

const transformListing = async (
  listing: OpenseaOrder,
  contractAddress: string
): Promise<Listing | null> => {
  const { offer, consideration } = listing.protocol_data.parameters;
  logger.info('start transform opensea listing');
  const orderHash = listing.order_hash;
  const protocolAddress = listing.protocol_address;

  try {
    const listingSignature = await getListingSignature(orderHash, protocolAddress);

    return {
      orderHash,
      identifierOrCriteria: offer[0].identifierOrCriteria,
      contractAddress,
      listingTime: new Date(listing.created_date),
      endTime: new Date(listing.closing_date),
      price: listing.current_price,
      currency: consideration.length
        ? getSymbolByContractAddress(consideration[0].token)
        : BASE_SYMBOL,
      protocolData: {
        ...listing.protocol_data,
        signature: listingSignature
      },
      startTime: new Date(listing.listing_time * 1000),
      platform: PLATFORM_OPENSEA,
      chainId: Number(currentChainId),
      protocolContract: getProtocolContract(protocolAddress),
      protocolVersion: getProtocolVersion(protocolAddress)
    };
  } catch (error) {
    logger.error(`Getting listing signature by ${orderHash} listing failed`, error);
    return null;
  }
};

const findLowestListings = (listings: OpenseaOrder[]) => {
  const listingMap = groupBy(listings, (value: OpenseaOrder) => {
    return value.protocol_data.parameters.offer[0].identifierOrCriteria;
  });
  const lowestListings: OpenseaOrder[] = flatten(
    map(
      listingMap,
      (items: OpenseaOrder[]) =>
        orderBy(items, (item: OpenseaOrder) => Number(item.current_price), ['asc'])[0]
    )
  );
  return lowestListings;
};

const filterListings = (
  { orders: listings }: OpenseaListings,
  contractAddress: string
): Promise<Listing[]> => {
  const validListings = findLowestListings(listings.filter(item => !isFilterListing(item)));
  return validListings.reduce((promise: Promise<Listing[]>, listing) => {
    return promise.then(async totalListings => {
      const newList = await transformListing(listing, contractAddress);
      return newList ? [...totalListings, newList] : totalListings;
    });
  }, Promise.resolve([]));
};

export const getListingsResultByAsset = async (
  contractAddress: string,
  assetIds: string[]
): Promise<Listing[]> => {
  try {
    const tokenIds = assetIds.map(id => `token_ids=${id}`).join('&');
    const result = await getData<OpenseaListings>(getListingsRequestUrl(tokenIds, contractAddress));
    return filterListings(result, contractAddress);
  } catch (error) {
    await putMetricData(Metrics.OpenSeaEventHandlerError, 1);
    logger.error('Getting listings by asset failed', error);
    return [];
  }
};

export const deleteOpenseaListingsByOrderHash = async (
  orderHash: string
): Promise<DeleteResult | null> => {
  try {
    logger.info('orderHash', orderHash);
    return ListingEntity.delete({
      orderHash
    });
  } catch (e) {
    logger.error('Error while deleting Opensea listings by order hash', e);
    await putMetricData(Metrics.PostgresError, 1);
    return null;
  }
};
