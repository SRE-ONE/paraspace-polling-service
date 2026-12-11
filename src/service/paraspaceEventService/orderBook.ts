import { get } from 'lodash';
import { Not } from 'typeorm';
import { OrderBookEntity, OrderSide, OrderStatus } from '@/entity/OrderBookEntity';
import logger from '@/logger';
import { putMetricData, Metrics } from '@/aws/cloudwatch';
import { ListingViewEntity } from '@/entity/ListingViewEntity';
import { updateAssetLastPrice } from '../assetService';
import { AppDataSource } from '@/loaders/postgresLoader';
import { FulfillOrderByOrderIdProps } from './types';

export const updateParaSpaceListingByAssets = async (
  identifierOrCriteria: string,
  contractAddress: string
) => {
  try {
    logger.info('updateParaSpaceListingByAssets', identifierOrCriteria, contractAddress);
    const listings = await OrderBookEntity.findBy({
      identifierOrCriteria,
      contractAddress,
      side: OrderSide.Consideration,
      status: OrderStatus.Ready
    });
    const mappedListings = listings.map(item => ({
      ...item,
      status: OrderStatus.Invalid
    })) as OrderBookEntity[];
    await OrderBookEntity.save(mappedListings);
    return mappedListings;
  } catch (e) {
    logger.error('error while updating ParaSpace listings by assets', e);
    await putMetricData(Metrics.PostgresError, 1);
    return null;
  }
};

export const updateParaSpaceListingByOrderHash = async (orderHash: string) => {
  try {
    logger.info('updateParaSpaceListingByOrderHash', orderHash);
    const listing = await OrderBookEntity.findOneBy({ orderHash });
    if (!listing) return {};
    return OrderBookEntity.save({ ...listing, status: OrderStatus.Cancelled });
  } catch (e) {
    logger.error('error while update ParaSpace listing by order hash');
    logger.error(e);
    return null;
  }
};

export const fullfilListing = async (
  contractAddress: string,
  identifierOrCriteria: string,
  newOwner: string
) => {
  const lowestPriceListing = await ListingViewEntity.findOneBy({
    contractAddress,
    identifierOrCriteria,
    listingRank: 1
  });

  if (!lowestPriceListing) return lowestPriceListing;

  const listings = await OrderBookEntity.findBy({
    identifierOrCriteria,
    contractAddress,
    side: OrderSide.Consideration,
    status: OrderStatus.Ready
  });
  const mappedListings = listings.map(item => {
    if (item.orderHash === lowestPriceListing.orderHash) {
      return { ...item, owner: newOwner, status: OrderStatus.Finalized };
    }
    return { ...item, status: OrderStatus.Invalid };
  }) as OrderBookEntity[];
  await OrderBookEntity.save(mappedListings);

  await updateAssetLastPrice(lowestPriceListing, identifierOrCriteria, newOwner);
  return lowestPriceListing;
};

export const orderBookRepository = AppDataSource.getRepository(OrderBookEntity);

export const updateRelatedOffersAndListings = async (
  order: OrderBookEntity,
  identifierOrCriteria: string
) => {
  const { orderHash, maker, contractAddress } = order;
  await Promise.all([
    OrderBookEntity.update(
      {
        orderHash: Not(orderHash),
        maker,
        contractAddress,
        identifierOrCriteria,
        side: OrderSide.Offer
      },
      {
        status: OrderStatus.Invalid
      }
    ),
    OrderBookEntity.update(
      {
        contractAddress,
        identifierOrCriteria,
        side: OrderSide.Consideration,
        status: OrderStatus.Ready
      },
      { status: OrderStatus.Invalid }
    )
  ]);
};

export const orderBookEntityMapper = (entity: OrderBookEntity | null) => {
  if (!entity) return null;
  return {
    maker: entity.maker,
    taker: entity.taker,
    hash: entity.orderHash,
    offerItems: entity.protocolData.parameters.offer,
    considerationItems: entity.protocolData.parameters.consideration,
    creditData: entity.creditData,
    startTime: entity.startTime,
    expirationTime: entity.expirationTime,
    status: entity.status,
    protocolData: entity.protocolData,
    offerValue: get(entity, 'offerValue', null),
    to: get(entity, 'asset.ownedBy', null),
    target: entity.target,
    protocolContract: entity.protocolContract,
    protocolVersion: entity.protocolVersion,
    chainId: entity.chainId
  };
};

export const fulfillOrderByOrderId = async ({
  identifierOrCriteria,
  contractAddress,
  orderId,
  newOwner
}: FulfillOrderByOrderIdProps) => {
  const foundOrders = await orderBookRepository.findBy({ contractAddress, identifierOrCriteria });
  const orderData = foundOrders.find(order => order.protocolData.signature === orderId);
  if (!orderData) {
    return null;
  }
  orderData.status = OrderStatus.Finalized;
  orderData.save();
  await updateRelatedOffersAndListings(orderData, identifierOrCriteria);
  await updateAssetLastPrice(orderData, identifierOrCriteria, newOwner);

  return orderBookEntityMapper(orderData);
};
