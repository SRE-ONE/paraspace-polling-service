import { createLogger, format, transports } from 'winston';

const addErrorStack = format(info => {
  const error = info.error || info.err;
  if (error && error instanceof Error) {
    return {
      errorStack: error.stack && error.stack.split('\n'),
      ...info
    };
  }
  return info;
});

const logger = createLogger({
  level: 'info',
  format: format.combine(
    format.errors({ stack: true }),
    addErrorStack(),
    format.timestamp({
      format: 'YYYY-MM-DD HH:mm:ss'
    }),
    format.json()
    // format.printf(({ level, message, timestamp }) => {
    //   return `${timestamp} ${level}: ${message}`;
    // })
  ),
  transports: [new transports.Console()]
});
export default logger;
