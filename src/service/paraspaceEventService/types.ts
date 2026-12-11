import { ethers } from 'ethers';
import { ethereumProvider as paraSpaceProvider } from '@/getParaSpaceProvider';

export enum EventName {
  SupplyERC721 = 'SupplyERC721',
  WithdrawERC721 = 'WithdrawERC721',
  OrderCancelled = 'OrderCancelled',
  BuyWithCredit = 'BuyWithCredit',
  AcceptBidWithCredit = 'AcceptBidWithCredit',
  LiquidateERC721 = 'LiquidateERC721',
  PairStakingBreakUp = 'PairStakingBreakUp',
  PairStakingMatched = 'PairStakingMatched',
  NMAYCTransfer = 'NMAYCTransfer',
  NBAYCTransfer = 'NBAYCTransfer',
  NBAKCTransfer = 'NBAKCTransfer'
}

export const getParaSpaceEvents = (): Record<
  keyof typeof EventName,
  { event: ethers.EventFilter; contract?: ethers.Contract; isSaveEvent: boolean }
> => ({
  [EventName.SupplyERC721]: {
    event: paraSpaceProvider.poolContract.filters.SupplyERC721(),
    contract: paraSpaceProvider.poolContract,
    isSaveEvent: true
  },
  [EventName.WithdrawERC721]: {
    event: paraSpaceProvider.poolContract.filters.WithdrawERC721(),
    contract: paraSpaceProvider.poolContract,
    isSaveEvent: true
  },
  [EventName.BuyWithCredit]: {
    event: paraSpaceProvider.poolContract.filters.BuyWithCredit(),
    contract: paraSpaceProvider.poolContract,
    isSaveEvent: true
  },
  [EventName.AcceptBidWithCredit]: {
    event: paraSpaceProvider.poolContract.filters.AcceptBidWithCredit(),
    contract: paraSpaceProvider.poolContract,
    isSaveEvent: true
  },
  [EventName.LiquidateERC721]: {
    event: paraSpaceProvider.poolContract.filters.LiquidateERC721(),
    contract: paraSpaceProvider.poolContract,
    isSaveEvent: true
  },
  [EventName.PairStakingMatched]: {
    event: paraSpaceProvider.p2pStakingContract.filters.PairStakingMatched(),
    contract: paraSpaceProvider.p2pStakingContract,
    isSaveEvent: true
  },
  [EventName.PairStakingBreakUp]: {
    event: paraSpaceProvider.p2pStakingContract.filters.PairStakingBreakUp(),
    contract: paraSpaceProvider.p2pStakingContract,
    isSaveEvent: true
  },
  [EventName.OrderCancelled]: {
    event: paraSpaceProvider.seaportContract.filters.OrderCancelled(),
    contract: paraSpaceProvider.seaportContract,
    isSaveEvent: true
  },
  [EventName.NMAYCTransfer]: {
    event: paraSpaceProvider.nMAYCContract.filters.Transfer(null, null, null),
    isSaveEvent: false
  },
  [EventName.NBAYCTransfer]: {
    event: paraSpaceProvider.nBAYCContract.filters.Transfer(null, null, null),
    isSaveEvent: false
  },
  [EventName.NBAKCTransfer]: {
    event: paraSpaceProvider.nBAKCContract.filters.Transfer(null, null, null),
    isSaveEvent: false
  }
});

export type FulfillOrderByOrderIdProps = {
  contractAddress: string;
  identifierOrCriteria: string;
  newOwner: string;
  orderId: string;
};
