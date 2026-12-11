import logger from '@/logger';

export type VoidFn = () => void;
export type PromiseVoidFn = () => Promise<void>;
export type PollingFn<T> = () => T;

// TODO: may need to add CloudWatch Metrics later for the monitor purpose
export type PollerConfig<T> = {
  pollingFn: PollingFn<T>;
  interval: number;
  name: string;
};

/**
 *
 * This function doesn't guarantee the interval. It depends on the time used to run the polling function passed in.
 *
 * @param pollingFn: The function to run periodically.
 * @param interval: Time of milliseconds to wait until next run.
 *
 * no return value,
 */
export const runAndReschedule = async <T>(pollingFn: PollingFn<T>, interval: number) => {
  try {
    await pollingFn();
  } catch (error) {
    logger.error(`Failed to run the function: ${pollingFn.name}`, { error });
  } finally {
    setTimeout(async () => runAndReschedule(pollingFn, interval), interval);
  }
};

export const createPoller =
  <T>(pollerConfig: PollerConfig<T>): PromiseVoidFn =>
  async () =>
    runAndReschedule(pollerConfig.pollingFn, pollerConfig.interval);

export const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
