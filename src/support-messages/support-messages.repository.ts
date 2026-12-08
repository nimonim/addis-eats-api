import { Injectable } from '@nestjs/common';
import { SupportMessage } from './support-message.types';

export const SUPPORT_MESSAGE_REPOSITORY = Symbol('SUPPORT_MESSAGE_REPOSITORY');

export interface SupportMessageRepository {
  all(): SupportMessage[];
  byId(id: number): SupportMessage | undefined;
  save(entry: SupportMessage): SupportMessage;
}

@Injectable()
export class InMemorySupportMessageRepository
  implements SupportMessageRepository
{
  private readonly store = new Map<number, SupportMessage>();

  all(): SupportMessage[] {
    return Array.from(this.store.values());
  }

  byId(id: number): SupportMessage | undefined {
    return this.store.get(id);
  }

  save(entry: SupportMessage): SupportMessage {
    this.store.set(entry.id, entry);
    return entry;
  }
}
