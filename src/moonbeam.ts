import { VoidFn } from '@/utils/poller';
import { timelockQueuesPolling1, timelockQueuesPolling2 } from '@/service/timelockService';

const startPollers: VoidFn = async () => {
  timelockQueuesPolling1();
  timelockQueuesPolling2();
};

export default startPollers;
