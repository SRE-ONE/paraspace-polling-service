import { AssetEntity } from '@/entity/AssetEntity';
import { ListingViewEntity } from '@/entity/ListingViewEntity';
import { OrderBookEntity } from '@/entity/OrderBookEntity';

type UpdateAssetParams = {
  ownedBy: string;
  lastPrice?: string;
  lastPriceCurrency?: string;
};

export const updateAsset = async (
  contractAddress: string,
  identifierOrCriteria: string,
  updateAssetParams: UpdateAssetParams
) =>
  AssetEntity.update(
    {
      identifierOrCriteria,
      contractAddress
    },
    updateAssetParams
  );

export const updateAssetLastPrice = async (
  order: OrderBookEntity | ListingViewEntity,
  identifierOrCriteria: string,
  owner: string
) => {
  const { contractAddress, amount, currency } = order;
  const foundAsset = await AssetEntity.findOneBy({
    contractAddress,
    identifierOrCriteria
  });
  if (foundAsset) {
    foundAsset.lastPrice = amount;
    foundAsset.lastPriceCurrency = currency;
    foundAsset.ownedBy = owner;
    await foundAsset.save();
  }
};
