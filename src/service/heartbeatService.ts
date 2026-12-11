import { Metrics, putMetricData } from '@/aws/cloudwatch';
import logger from '@/logger';
import { PollerConfig, createPoller } from '@/utils';

const heartBeatPollerConfig: PollerConfig<void> = {
  pollingFn: () => {
    logger.info('Running heart beat poller!');
    putMetricData(Metrics.ParaSpacePollingServiceHeartbeat, 1);
  },
  name: 'Heart Beat Poller',
  interval: 5 * 1000
};

export default createPoller(heartBeatPollerConfig);
