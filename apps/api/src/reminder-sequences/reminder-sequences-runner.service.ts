import { Inject, Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { AppConfig, CONFIG } from '../config';
import { HeartbeatsService } from '../operations/heartbeats.service';
import { ReminderSequencesService } from './reminder-sequences.service';

const NAME = 'Payment reminders';

/**
 * Sends staged payment reminders (AR-024) in the background: every REMINDER_SEQUENCE_RUNNER_INTERVAL_SECONDS
 * each organisation whose reminder sequence is on sends the reminders due that day (each stage once per invoice).
 */
@Injectable()
export class ReminderSequencesRunnerService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger('ReminderSequences');
  private timer: NodeJS.Timeout | null = null;
  private inFlight: Promise<unknown> | null = null;

  constructor(
    private readonly sequences: ReminderSequencesService,
    @Inject(CONFIG) private readonly config: AppConfig,
    private readonly heartbeats: HeartbeatsService,
  ) {}

  onApplicationBootstrap() {
    const every = this.config.REMINDER_SEQUENCE_RUNNER_INTERVAL_SECONDS;
    this.heartbeats.register(NAME, every);
    if (every > 0) {
      this.timer = setInterval(() => void this.heartbeats.track(NAME, () => this.tick()), every * 1000);
      this.timer.unref();
      this.logger.log(`Payment reminders are sent as invoices reach each stage, checked every ${every} s`);
    }
  }

  async onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    await this.inFlight?.catch(() => undefined);
  }

  tick() {
    if (!this.inFlight) this.inFlight = this.sequences.runAll().finally(() => (this.inFlight = null));
    return this.inFlight;
  }
}
