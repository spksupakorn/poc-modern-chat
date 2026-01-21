import { injectable } from 'inversify';
import pino from 'pino';

@injectable()
export class Logger {
  private logger: pino.Logger;

  constructor() {
    this.logger = pino({
      level: process.env.LOG_LEVEL || 'info',
      transport: process.env.NODE_ENV === 'development' ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss Z',
          ignore: 'pid,hostname',
        },
      } : undefined,
    });
  }

  info(message: string, ...args: any[]): void {
    this.logger.info(args.length > 0 ? { ...args[0] } : {}, message);
  }

  error(message: string, error?: Error | unknown, ...args: any[]): void {
    if (error instanceof Error) {
      this.logger.error({ err: error, ...args[0] }, message);
    } else {
      this.logger.error({ error, ...args[0] }, message);
    }
  }

  warn(message: string, ...args: any[]): void {
    this.logger.warn(args.length > 0 ? { ...args[0] } : {}, message);
  }

  debug(message: string, ...args: any[]): void {
    this.logger.debug(args.length > 0 ? { ...args[0] } : {}, message);
  }

  child(bindings: Record<string, any>): Logger {
    const childLogger = new Logger();
    childLogger.logger = this.logger.child(bindings);
    return childLogger;
  }
}
