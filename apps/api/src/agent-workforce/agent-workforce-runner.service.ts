import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from "@nestjs/common";
import { AppConfig, CONFIG } from "../config";
import { HeartbeatsService } from "../operations/heartbeats.service";
import { AgentWorkforceService } from "./agent-workforce.service";

const NAME = "AI workforce";

/**
 * Runs AI workforce tasks in the background (AGENT-046): woken by each new task, and every
 * AGENT_WORKFORCE_RUNNER_INTERVAL_SECONDS for dependencies that finished, retries that are due and
 * tasks left by a server that stopped. 0 turns it off, and tasks then wait.
 */
@Injectable()
export class AgentWorkforceRunnerService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger("AgentWorkforce");
  private timer: NodeJS.Timeout | null = null;
  private inFlight: Promise<unknown> | null = null;
  private again = false;
  private stopped = false;

  constructor(
    private readonly workforce: AgentWorkforceService,
    @Inject(CONFIG) private readonly config: AppConfig,
    private readonly heartbeats: HeartbeatsService,
  ) {}

  onApplicationBootstrap() {
    const every = this.config.AGENT_WORKFORCE_RUNNER_INTERVAL_SECONDS;
    this.heartbeats.register(NAME, every);
    if (every > 0) {
      this.workforce.onWake(() => void this.tick());
      this.timer = setInterval(
        () => void this.heartbeats.track(NAME, () => this.tick()),
        every * 1000,
      );
      this.timer.unref();
      this.logger.log(
        `AI workforce tasks run in the background, and waiting ones are checked every ${every} s`,
      );
    }
  }

  async onModuleDestroy() {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    await this.inFlight?.catch(() => undefined);
  }

  /** Runs until nothing is due; a wake while it runs makes it look once more. */
  tick() {
    if (this.inFlight) {
      this.again = true;
      return this.inFlight;
    }
    const run = async () => {
      do {
        this.again = false;
        await this.workforce.runWaiting();
      } while (this.again && !this.stopped);
    };
    this.inFlight = run()
      .catch((e: Error) =>
        this.logger.warn(`Running agent tasks failed: ${e.message}`),
      )
      .finally(() => (this.inFlight = null));
    return this.inFlight;
  }
}
