import { chunk, flatten, values, mapValues, filter } from 'lodash';
import { getData } from './utils/getData';
import { Collection, OpenseaCollection } from './types';
import {
  COLLECTIONS_CONFIG,
  OPENSEA_BASE_URL_V1,
  OPENSEA_PROD_BASE_URL_V1,
  TESTNET_TO_PROD_SLUG_MAP,
  SERIAL,
  PROTOCOL_FEES,
  CollectionName,
  getCollectionAddressBySlug,
  getSymbolBySlug,
  TESTNET_CONTRACT_ADDR_REPLACE_MAP,
  COLLECTION_SLUG_LIST
} from './constants';
import { isProduction } from '@/config';
import { convertToChecksumAddress } from '@/utils/contract';
import { putMetricData, Metrics } from '@/aws/cloudwatch';
import logger from '@/logger';
import { CollectionEntity } from '@/entity/CollectionEntity';
import { sleep, PollerConfig, createPoller } from '@/utils/poller';

const transformCollection = ({ collection }: OpenseaCollection, slug: string): Collection => {
  const foundCollection = values(COLLECTIONS_CONFIG).find(config => config.slug === slug);
  const paymentTokens = collection.payment_tokens.map(({ symbol, address }) => ({
    symbol,
    address
  }));
  const sellerFees = mapValues(collection.fees.seller_fees, _ => 50);
  const fees = { ...collection.fees, ...PROTOCOL_FEES, seller_fees: sellerFees };
  return {
    name: foundCollection?.name ?? '',
    description: collection.description || undefined,
    external: collection.external_url,
    imageUrl: collection.image_url,
    contractAddress: convertToChecksumAddress(
      collection.primary_asset_contracts[0]?.address ?? getCollectionAddressBySlug(slug)
    ),
    standard: collection.primary_asset_contracts[0]?.schema_name,
    symbol: collection.primary_asset_contracts[0]?.symbol ?? getSymbolBySlug(slug),
    marketCap: collection.stats.market_cap,
    itemCount: collection.stats.count,
    paymentTokens,
    fees,
    floorPrice: collection.stats.floor_price
  };
};

const getCollectionByUrl = async (slug: string) => {
  const collectionData = await getData<OpenseaCollection>(
    `${OPENSEA_BASE_URL_V1}/collection/${slug}`
  )
    .then(collection => transformCollection(collection, slug))
    .catch(async error => {
      await putMetricData(Metrics.OpenSeaEventHandlerError, 1);
      logger.error(`Getting collection from Opensea failed`, error);
      return {} as Collection;
    });

  if (isProduction) {
    return collectionData;
  }

  // testnet openSea api data is missing several fields for a collection, making it up from mainnet api
  const mainnetSlug = TESTNET_TO_PROD_SLUG_MAP[slug];
  const mainnetData = await getData<OpenseaCollection>(
    `${OPENSEA_PROD_BASE_URL_V1}/collection/${mainnetSlug}`
  )
    .then(mainnetCollection => transformCollection(mainnetCollection, slug))
    .catch(async error => {
      await putMetricData(Metrics.OpenSeaEventHandlerError, 1);
      logger.error(`Getting collection from Opensea failed`, error);
      return {} as Collection;
    });

  return {
    name: collectionData.name,
    description: mainnetData.description,
    external: mainnetData.external,
    imageUrl: mainnetData.imageUrl,
    contractAddress: collectionData.contractAddress,
    standard: collectionData.standard,
    symbol: mainnetData.symbol,
    marketCap: mainnetData.marketCap,
    itemCount: mainnetData.itemCount,
    paymentTokens: collectionData.paymentTokens,
    fees: mainnetData.fees,
    floorPrice: mainnetData.floorPrice
  };
};

const getCollectionsByUrl = async (slugGroup: string[]): Promise<Collection[]> =>
  Promise.all(slugGroup.map((slug: string) => getCollectionByUrl(slug))).then(collections =>
    flatten(collections)
  );

export const getCollections = (collectionSlugList: string[]): Promise<Collection[]> =>
  chunk(
    collectionSlugList.filter(
      slug => slug && slug !== COLLECTIONS_CONFIG[CollectionName.UNISWAP_LP]?.slug
    ),
    SERIAL
  ).reduce(
    (collectionsPromise: Promise<Collection[]>, slugGroup: string[]) =>
      collectionsPromise
        .then(async collections => [...collections, ...(await getCollectionsByUrl(slugGroup))])
        .then(async collections => {
          await sleep(1000);
          return collections;
        }),
    Promise.resolve([])
  );

const mapToTestnetPaymentTokens = (collection: Collection): Collection => ({
  ...collection,
  paymentTokens: collection.paymentTokens.map(token => ({
    ...token,
    address:
      TESTNET_CONTRACT_ADDR_REPLACE_MAP[convertToChecksumAddress(token.address)] ??
      convertToChecksumAddress(token.address)
  })),
  contractAddress: collection.contractAddress
});

const updateCollection = async (collection: Collection) => {
  try {
    logger.info('saveCollection', collection);
    return CollectionEntity.update(
      {
        symbol: collection.symbol
      },
      {
        description: collection.description,
        marketCap: collection.marketCap,
        itemCount: collection.itemCount,
        floorPrice: collection.floorPrice,
        fees: collection.fees
      }
    );
  } catch (e) {
    logger.error('Error while saving collection', e);
    await putMetricData(Metrics.PostgresError, 1);
    return null;
  }
};

// Since we are going to do it for all the collections, so we process all collection at the same time
const updateCollectionData = async (collectionSlugList: string[]): Promise<Collection[]> => {
  const collections: Collection[] = (await getCollections(collectionSlugList))
    .filter(collection => collection.contractAddress)
    .map(collection => (isProduction ? collection : mapToTestnetPaymentTokens(collection)));
  await Promise.all(collections.map(async collection => updateCollection(collection)));
  return collections;
};

const updateCollectionPollerConfig: PollerConfig<void> = {
  pollingFn: async () => {
    logger.info('Start updating the collection.');
    await updateCollectionData(
      filter(COLLECTION_SLUG_LIST, slug => slug !== COLLECTIONS_CONFIG[CollectionName.SEWER]?.slug)
    );
    logger.info('Completed updating the collection.');
  },
  name: 'Update Collection Data',
  interval: 60 * 15 * 1000
};

export default createPoller(updateCollectionPollerConfig);
