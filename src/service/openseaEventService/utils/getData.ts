import axios from 'axios';
import logger from '@/logger';
import { env, isProduction } from '@/config';
import { getRandomValue } from '@/utils';

type OpenseaRequestConfig = {
  method: string;
  proxy?: {
    host: string;
    port: number;
  };
  maxContentLength?: number;
  headers?: { 'X-API-KEY'?: string; 'content-type'?: string };
};

type GlobalData = {
  currentCollectionName: string;
  currentContractAddress: string;
  requestType: string;
};

export const globalData: GlobalData = {
  currentCollectionName: '',
  currentContractAddress: '',
  requestType: ''
};

export const changeGlobalData = (
  currentCollectionName: string,
  currentContractAddress: string,
  requestType: string
) => {
  globalData.currentCollectionName = currentCollectionName;
  globalData.currentContractAddress = currentContractAddress;
  globalData.requestType = requestType;
};

const getOpenSeaRequestConfig = (method: string, isMainnet: boolean) => {
  const defaultOpenSeaRequestConfig = {
    method,
    headers: { 'content-type': 'application/json' },
    maxContentLength: Infinity
  };

  if (isMainnet) {
    return {
      ...defaultOpenSeaRequestConfig,
      headers: {
        ...defaultOpenSeaRequestConfig.headers,
        'X-API-KEY': getRandomValue(env.OPENSEA_API_KEY)
      }
    };
  }

  return defaultOpenSeaRequestConfig;
};

/**
 * We could use several layer to do the request. This is the bottom layer which send the requests. And we could have:
 *    - A manager layer. In this layer, we could:
 *      send the request by batch: Promise.all(itemBatch.map((id) => getData(id)) and record the errors we have.
 *      solve the errors
 *      record the current progress if necessary
 *      retry if it's the requirement
 */

const openseaAxios = axios.create();
openseaAxios.interceptors.response.use(
  response => response,
  err => {
    logger.error({
      errMessage: err.message,
      errUrl: err.config.url,
      logFromScript: process.env.LOG_FROM_SCRIPT,
      ...globalData
    });
    return err;
  }
);

export const getData = async <T>(
  url: string,
  defaultConfig?: {
    isMainnet?: boolean;
    method?: string;
    data?: object;
  }
): Promise<T> => {
  const { isMainnet = isProduction, method = 'GET', data } = defaultConfig ?? {};
  const requestConfig: OpenseaRequestConfig = getOpenSeaRequestConfig(method, isMainnet);

  if (method === 'POST') {
    return (await openseaAxios.post(url, data, requestConfig)).data;
  }

  return (await openseaAxios.get(url, requestConfig)).data;
};
