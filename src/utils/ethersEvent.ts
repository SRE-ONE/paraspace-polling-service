import { BigNumber } from 'ethers';

export const transformEventArgs = (EventArgs: any): any => {
  if (BigNumber.isBigNumber(EventArgs)) return EventArgs.toString();
  if (Array.isArray(EventArgs)) return transformEventArgs({ ...EventArgs });
  if (typeof EventArgs === 'object') {
    const result: any = {};
    Object.keys(EventArgs).forEach(key => {
      result[key] = transformEventArgs(EventArgs[key]);
    });
    return result;
  }
  return EventArgs;
};
