import { CloudWatch } from 'aws-sdk';
import type { PutMetricDataInput } from 'aws-sdk/clients/cloudwatch';
import { NodeEnv, env } from '@/config';
import logger from '@/logger';
import { Version } from '../config/types';

export enum Metrics {
  ParaSpacePollingServiceHeartbeat = 'ParaSpacePollingServiceHeartbeat',
  OpenSeaEventHandlerError = 'OpenSeaEventHandlerError',
  PostgresError = 'PostgresError',
  RedisError = 'RedisError',
  ParaSpaceEventHandlerError = 'ParaSpaceEventHandlerError',
  AutoCompoundHistoryHandlerError = 'AutoCompoundHistoryHandlerError',
  SuppliedTokensError = 'SuppliedTokensError',
  TimelockQueueError = 'TimelockQueueError',
  ParaAccountPollingError = 'ParaAccountPollingError',
  RPCError = 'RPCError',
  VerifyParaAccountStatusError = 'VerifyParaAccountStatusError'
}

const cloudwatchClient = new CloudWatch();

export const putMetricData = async (metricName: string, value: number) => {
  if (env.NODE_ENV === NodeEnv.Dev) return;
  const version = env.VERSION;
  const network = env.NETWORK;
  const params: PutMetricDataInput = {
    MetricData: [
      {
        MetricName: metricName,
        Value: value,
        Dimensions: [
          {
            Name: 'Env',
            Value: env.SERVER_ENV
          },
          {
            Name: 'Network',
            Value: version === Version.Version1 ? `${network}-${version}` : network
          }
        ]
      }
    ],
    Namespace: 'paraspace-polling-service'
  };
  try {
    logger.info(`Start to send ${metricName} metric to cloudwatch.`);
    await cloudwatchClient.putMetricData(params).promise();
    logger.info(`Send ${metricName} metric to cloudwatch successfully.`);
  } catch (error) {
    logger.error(`Send ${metricName} metric failed to cloudwatch`, { error });
  }
};
