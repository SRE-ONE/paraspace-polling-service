import { PollerConfig, createPoller } from '@/utils';
import {
  updateReadyApeListing,
  updateInactiveApeListing,
  updateReadyApeCoinListing,
  updateInactiveApeCoinListing
} from './P2PApeStakingService';

export { handleNTokenTransferEvent } from './P2PApeStakingService';
export { pairStakingMatchedHandle, pairStakingBreakUpHandle } from './pairStakingEventService';

const updateP2PReadyApeListingPollerConfig: PollerConfig<void> = {
  pollingFn: updateReadyApeListing,
  name: 'Store Supplied Tokens',
  interval: 30 * 1000
};

const updateP2PInactiveApeListingPollerConfig: PollerConfig<void> = {
  pollingFn: updateInactiveApeListing,
  name: 'Store Supplied Tokens',
  interval: 30 * 1000
};

const updateP2PReadyApeCoinListingPollerConfig: PollerConfig<void> = {
  pollingFn: updateReadyApeCoinListing,
  name: 'Store Supplied Tokens',
  interval: 30 * 1000
};

const updateP2PInactiveApeCoinListingPollerConfig: PollerConfig<void> = {
  pollingFn: updateInactiveApeCoinListing,
  name: 'Store Supplied Tokens',
  interval: 60000 * 0.5
};

export const readyApeListingPolling = createPoller(updateP2PReadyApeListingPollerConfig);
export const inactiveApeListingPolling = createPoller(updateP2PInactiveApeListingPollerConfig);
export const readyApeCoinListingPolling = createPoller(updateP2PReadyApeCoinListingPollerConfig);
export const invalidApeCoinListingPolling = createPoller(
  updateP2PInactiveApeCoinListingPollerConfig
);
