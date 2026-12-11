import logger from '@/logger';
import { putMetricData, Metrics } from '@/aws/cloudwatch';
import { CompletedEventEntity } from '@/entity/CompletedEventEntity';
import { EventProcess, PLATFORM } from '@/config';

export const saveEventProcess = async (eventProcess: EventProcess) => {
  try {
    logger.info('saveEventProcess', eventProcess);
    return CompletedEventEntity.save(
      CompletedEventEntity.create<CompletedEventEntity>(eventProcess)
    );
  } catch (e) {
    logger.error('error while saving event process', e);
    await putMetricData(Metrics.PostgresError, 1);
    return null;
  }
};

export const getOpenseaEventProcess = async (): Promise<number> => {
  const OpenseaEventProcess = await CompletedEventEntity.findOneBy({
    platform: PLATFORM.OPENSEA
  });
  return OpenseaEventProcess?.eventId || 0;
};
