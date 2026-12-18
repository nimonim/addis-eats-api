import { Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readSeedSnapshot } from '../seed/seed-state.store';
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

  constructor(@Optional() configService?: ConfigService) {
    const snapshot = readSeedSnapshot(
      configService?.get<string>('SEED_STATE_PATH'),
    );
    if (snapshot) {
      for (const entry of snapshot.supportMessages) {
        this.store.set(entry.id, { ...entry });
      }
    }
  }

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
