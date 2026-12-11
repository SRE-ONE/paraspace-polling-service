import { ethers } from 'ethers';

import logger from '@/logger';
import { env } from '@/config';

class WssProviderSingleton {
  private static provider: ethers.providers.WebSocketProvider;

  private static readonly EXPECTED_PONG_BACK = 7500;

  private static readonly KEEP_ALIVE_CHECK_INTERVAL = 15000 * 60;

  private constructor() {
    logger.error('You can not call new ProviderSingleton constructor directly!');
  }

  private static getProvider(index: number) {
    const provider = new ethers.providers.WebSocketProvider(env.WSS_RPC_URLS[index]);

    return provider;
  }

  public static getInstance = () => {
    let index = 0;
    const connectWebsocketProvider = () => {
      const urlIndex = index % env.WSS_RPC_URLS.length;
      let pingTimeout: any = null;
      let keepAliveInterval: any = null;
      logger.info('start connecting WebSocketProvider');

      try {
        WssProviderSingleton.provider = WssProviderSingleton.getProvider(urlIndex);
        index += 1;

        // eslint-disable-next-line no-underscore-dangle
        const websocket = WssProviderSingleton.provider._websocket;
        websocket.on('open', () => {
          logger.info('Provider websocket connection was connected.');
          keepAliveInterval = setInterval(() => {
            websocket.ping();
            pingTimeout = setTimeout(() => {
              logger.info('Receive pong timeout, reconnect Provider websocket.');
              websocket.terminate();
            }, WssProviderSingleton.EXPECTED_PONG_BACK);
          }, WssProviderSingleton.KEEP_ALIVE_CHECK_INTERVAL);
        });

        websocket.on('close', () => {
          logger.info(`Provider websocket connection was closed on ${env.WSS_RPC_URLS[urlIndex]}.`);
          clearInterval(keepAliveInterval);
          clearTimeout(pingTimeout);
          logger.info('Reconnecting Provider websocket.');
          connectWebsocketProvider();
        });

        websocket.on('pong', () => {
          clearTimeout(pingTimeout);
        });

        websocket.on('error', (error: any) => {
          logger.error(
            `Provider websocket connection was error on ${env.WSS_RPC_URLS[urlIndex]}:`,
            { error }
          );
          websocket.terminate();
        });
      } catch (error) {
        logger.error('Provider websocket connection was failed:', { error });
      }
    };

    connectWebsocketProvider();
    return WssProviderSingleton.provider;
  };
}

export const webSocketProvider = WssProviderSingleton.getInstance();
