import { In } from 'typeorm';
import { get } from 'lodash';
import { CONTRACT_ADDRESS } from '@/config';
import { ListingViewEntity } from '@/entity/ListingViewEntity';
import logger from '@/logger';
import { PollerConfig, createPoller, getSymbolByContractAddress } from '@/utils';
import { OrderBookEntity, OrderStatus, OrderSide } from '@/entity/OrderBookEntity';
import { getP2PSuppliedTokens } from '../suppliedTokensService';

export const invalidShopListings = async () => {
  const shopListings: ListingViewEntity[] = await ListingViewEntity.findBy({
    contractAddress: In([CONTRACT_ADDRESS.MAYC, CONTRACT_ADDRESS.BAYC, CONTRACT_ADDRESS.BAKC]),
    listingRank: 0
  });
  logger.info(`Found ${shopListings.length} mayc/bayc/bakc shop listings`);
  await Promise.all(
    shopListings.map(async (listing: ListingViewEntity) => {
      const { contractAddress, identifierOrCriteria } = listing;
      const symbol = getSymbolByContractAddress(contractAddress);

      const p2pSuppliedTokens = await getP2PSuppliedTokens();
      const tokens: string[] = get(p2pSuppliedTokens, symbol, []);
      if (tokens.includes(identifierOrCriteria)) {
        logger.info(`Updating shop listings to invalid`, { contractAddress, identifierOrCriteria });
        OrderBookEntity.update(
          {
            contractAddress,
            identifierOrCriteria,
            status: OrderStatus.Ready,
            side: OrderSide.Consideration
          },
          {
            status: OrderStatus.Invalid
          }
        );
      }
    })
  );
};

const invalidShopListingsPollerConfig: PollerConfig<void> = {
  pollingFn: async () => {
    logger.info('Start invalid shop listings.');
    await invalidShopListings();
    logger.info('Completed invalid shop listings..');
  },
  name: 'Invalid Shop Listings',
  interval: 12 * 60 * 60 * 1000
};

export default createPoller(invalidShopListingsPollerConfig);
