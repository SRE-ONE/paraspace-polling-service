import { split } from 'lodash';

export * from './calculation';
export * from './contract';
export * from './env';
export * from './ethersEvent';
export * from './poller';

export const getRandomValue = (value: string) => {
  const values = split(value, ',');
  const len = values.length || 0;
  const idx = Math.floor(Math.random() * len);
  return values[idx] || '';
};

export const getKeyValue = <T, K extends keyof T>(obj: T, key: K): T[K] => obj[key];
export const getValueKey = (obj: any, key: string) =>
  (Object.keys(obj) as (keyof typeof obj)[]).find(item => {
    return obj[item] === key;
  });

export const eqAddr = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();
