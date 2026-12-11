/* eslint-disable camelcase */
// The data structure comes from opensea. So we disable the camelcase lint
import { ProtocolData } from '@/entity/ListingEntity';
import { Trait } from '@/entity/AssetEntity';

export type TraitType = string;
export type TraitSummary = Record<TraitType, TraitCount>;

export type ContractAddressAndTokenIds = {
  tokenIds: string[];
  contractAddress: string;
};

export type EventResult = {
  id: number;
  processedResult: string;
  processedTimes: number;
};

export type TraitCount = {
  value: string;
  count: number;
};

export type Asset = {
  identifierOrCriteria: string;
  ownedBy: string;
  collectionName: string;
  traits: Trait[];
  cursor: string;
  contractAddress: string;
  lastPrice: string;
  lastPriceCurrency: string;
};

type PaymentToken = {
  symbol: string;
  address: string;
};

type Fees = {
  seller_fees?: object;
  paraspace_fees?: object;
};

export type Collection = {
  name: string;
  symbol: string;
  description?: string;
  contractAddress: string;
  standard: string;
  marketCap: number;
  itemCount: number;
  imageUrl: string;
  traitSummary?: TraitSummary;
  external: string;
  paymentTokens: PaymentToken[];
  fees?: Fees;
  floorPrice: number;
};

export type Listing = {
  orderHash: string;
  identifierOrCriteria: string;
  contractAddress: string;
  startTime: Date;
  endTime: Date;
  price: string;
  currency: string;
  platform: string;
  protocolData: ProtocolData;
  listingTime: Date;
  chainId?: number;
  protocolContract?: string;
  protocolVersion?: string;
};

export type FulfillmentData = {
  fulfillment_data: {
    orders: {
      signature: string;
    }[];
  };
};

export type OpenseaCollection = {
  collection: {
    description: string;
    external_url: string;
    image_url: string;
    primary_asset_contracts: {
      address: string;
      schema_name: string;
      symbol: string;
    }[];
    stats: {
      market_cap: number;
      count: number;
      floor_price: number;
    };
    payment_tokens: {
      symbol: string;
      address: string;
    }[];
    fees: Fees;
  };
};

export type OpenseaAsset = {
  next: string;
  assets: {
    token_id: string;
    asset_contract: {
      name: string;
    };
    owner: {
      address: string;
    } | null;
    traits: {
      trait_type: string;
      value: string;
      trait_count: number;
    }[];
    last_sale: {
      total_price: string;
      payment_token: {
        symbol: string;
      };
      transaction: {
        from_account: {
          address: string;
        };
      };
    } | null;
  }[];
};

export type OpenseaOrder = {
  order_hash: string;
  created_date: string;
  closing_date: string;
  current_price: string;
  finalized: boolean;
  cancelled: boolean;
  protocol_data: ProtocolData;
  listing_time: number;
  order_type: string;
  protocol_address: string;
};

export type OpenseaListings = {
  orders: OpenseaOrder[];
};

export type Result<T> = {
  data: T[];
  count: number;
  timeElapsed: number;
};
