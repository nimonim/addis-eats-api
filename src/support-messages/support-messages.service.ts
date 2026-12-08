import { Inject, Injectable, NotFoundException, OnModuleDestroy } from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { AuthenticatedUser } from '../users/user.types';
import { CreateSupportMessageDto } from './dto/create-support-message.dto';
import { SupportCategory, SupportMessage } from './support-message.types';
import {
  SUPPORT_MESSAGE_REPOSITORY,
  SupportMessageRepository,
} from './support-messages.repository';

function classifySupportMessage(subject: string, message: string): SupportCategory {
  const combined = `${subject} ${message}`.toLowerCase();
  if (
    combined.includes('delivery') ||
    combined.includes('late') ||
    combined.includes('rider')
  ) {
    return 'DELIVERY';
  }
  if (
    combined.includes('pay') ||
    combined.includes('telebirr') ||
    combined.includes('refund') ||
    combined.includes('charge')
  ) {
    return 'PAYMENT';
  }
  if (
    combined.includes('order') ||
    combined.includes('dish') ||
    combined.includes('missing')
  ) {
    return 'ORDER_ISSUE';
  }
  return 'GENERAL';
}

@Injectable()
export class SupportMessagesService implements OnModuleDestroy {
  private readonly timers = new Set<NodeJS.Timeout>();

  constructor(
    @InjectPinoLogger(SupportMessagesService.name)
    private readonly logger: PinoLogger,
    @Inject(SUPPORT_MESSAGE_REPOSITORY)
    private readonly repository: SupportMessageRepository,
  ) {}

  onModuleDestroy(): void {
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    this.timers.clear();
  }

  create(dto: CreateSupportMessageDto, user: AuthenticatedUser): SupportMessage {
    const existing = this.repository.all();
    const nextId =
      existing.length === 0
        ? 1
        : Math.max(...existing.map((entry) => entry.id)) + 1;

    const record: SupportMessage = {
      id: nextId,
      userId: user.id,
      orderId: dto.orderId ?? null,
      subject: dto.subject,
      message: dto.message,
      category: null,
      createdAt: new Date(),
      categorizedAt: null,
    };

    const saved = this.repository.save(record);
    this.logger.info(
      { supportMessageId: saved.id, userId: user.id },
      'Created support message; queued async categorization',
    );

    const timer = setTimeout(() => {
      this.timers.delete(timer);
      const current = this.repository.byId(saved.id);
      if (!current || current.category !== null) {
        return;
      }
      current.category = classifySupportMessage(current.subject, current.message);
      current.categorizedAt = new Date();
      this.repository.save(current);
      this.logger.info(
        { supportMessageId: current.id, category: current.category },
        'Categorized support message asynchronously',
      );
    }, 120);
    timer.unref();
    this.timers.add(timer);

    return saved;
  }

  findOne(id: number, user: AuthenticatedUser): SupportMessage {
    const record = this.repository.byId(id);
    if (!record) {
      throw new NotFoundException(`Support message with id ${id} was not found`);
    }
    if (user.role !== 'staff' && record.userId !== user.id) {
      throw new NotFoundException(`Support message with id ${id} was not found`);
    }
    return record;
  }
}
