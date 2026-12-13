import { Prisma, type PrismaClient } from '@prisma/client';
import type {
  AiProviderId,
  AiProviderLastTestStatus,
  ConfigurableAiProviderId,
} from '@ois/contracts';

export const ACTIVE_PROVIDER_SETTING_KEY = 'ai.active_provider';

export interface StoredAiProviderRecord {
  provider: ConfigurableAiProviderId;
  enabled: boolean;
  model: string | null;
  baseUrl: string | null;
  encryptedApiKey: string | null;
  encryptionKeyId: string | null;
  lastTestedAt: Date | null;
  lastTestStatus: AiProviderLastTestStatus | null;
  lastTestMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpsertAiProviderInput {
  provider: ConfigurableAiProviderId;
  enabled?: boolean;
  model?: string | null;
  baseUrl?: string | null;
  encryptedApiKey?: string | null;
  encryptionKeyId?: string | null;
}

export interface UpdateProviderTestResultInput {
  provider: ConfigurableAiProviderId;
  lastTestedAt: Date;
  lastTestStatus: AiProviderLastTestStatus;
  lastTestMessage: string;
}

export interface AiProviderSettingsRepository {
  getActiveProvider(): Promise<AiProviderId | null>;
  setActiveProvider(provider: AiProviderId): Promise<void>;
  listProviderSettings(): Promise<StoredAiProviderRecord[]>;
  getProviderSetting(
    provider: ConfigurableAiProviderId,
  ): Promise<StoredAiProviderRecord | null>;
  upsertProviderSetting(input: UpsertAiProviderInput): Promise<StoredAiProviderRecord>;
  deleteProviderSetting(provider: ConfigurableAiProviderId): Promise<boolean>;
  updateTestResult(input: UpdateProviderTestResultInput): Promise<void>;
}

function mapProviderRecord(record: {
  provider: string;
  enabled: boolean;
  model: string | null;
  baseUrl: string | null;
  encryptedApiKey: string | null;
  encryptionKeyId: string | null;
  lastTestedAt: Date | null;
  lastTestStatus: string | null;
  lastTestMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
}): StoredAiProviderRecord {
  return {
    provider: record.provider as ConfigurableAiProviderId,
    enabled: record.enabled,
    model: record.model,
    baseUrl: record.baseUrl,
    encryptedApiKey: record.encryptedApiKey,
    encryptionKeyId: record.encryptionKeyId,
    lastTestedAt: record.lastTestedAt,
    lastTestStatus:
      record.lastTestStatus === 'ok' || record.lastTestStatus === 'failed'
        ? record.lastTestStatus
        : null,
    lastTestMessage: record.lastTestMessage,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function createPrismaAiProviderSettingsRepository(
  prisma: PrismaClient,
): AiProviderSettingsRepository {
  return {
    async getActiveProvider(): Promise<AiProviderId | null> {
      const setting = await prisma.systemSetting.findUnique({
        where: { key: ACTIVE_PROVIDER_SETTING_KEY },
      });
      if (!setting) {
        return null;
      }
      if (
        setting.value === 'mock' ||
        setting.value === 'gemini' ||
        setting.value === 'openai' ||
        setting.value === 'ollama'
      ) {
        return setting.value;
      }
      return null;
    },

    async setActiveProvider(provider: AiProviderId): Promise<void> {
      await prisma.systemSetting.upsert({
        where: { key: ACTIVE_PROVIDER_SETTING_KEY },
        create: { key: ACTIVE_PROVIDER_SETTING_KEY, value: provider },
        update: { value: provider },
      });
    },

    async listProviderSettings(): Promise<StoredAiProviderRecord[]> {
      const records = await prisma.aiProviderSetting.findMany();
      return records
        .filter(
          (row) =>
            row.provider === 'gemini' ||
            row.provider === 'openai' ||
            row.provider === 'ollama',
        )
        .map(mapProviderRecord);
    },

    async getProviderSetting(
      provider: ConfigurableAiProviderId,
    ): Promise<StoredAiProviderRecord | null> {
      const record = await prisma.aiProviderSetting.findUnique({
        where: { provider },
      });
      return record ? mapProviderRecord(record) : null;
    },

    async upsertProviderSetting(
      input: UpsertAiProviderInput,
    ): Promise<StoredAiProviderRecord> {
      const updateData: Prisma.AiProviderSettingUpdateInput = {};
      if (input.enabled !== undefined) {
        updateData.enabled = input.enabled;
      }
      if (input.model !== undefined) {
        updateData.model = input.model;
      }
      if (input.baseUrl !== undefined) {
        updateData.baseUrl = input.baseUrl;
      }
      if (input.encryptedApiKey !== undefined) {
        updateData.encryptedApiKey = input.encryptedApiKey;
      }
      if (input.encryptionKeyId !== undefined) {
        updateData.encryptionKeyId = input.encryptionKeyId;
      }

      const saved = await prisma.aiProviderSetting.upsert({
        where: { provider: input.provider },
        create: {
          provider: input.provider,
          enabled: input.enabled ?? true,
          model: input.model ?? null,
          baseUrl: input.baseUrl ?? null,
          encryptedApiKey: input.encryptedApiKey ?? null,
          encryptionKeyId: input.encryptionKeyId ?? null,
        },
        update: updateData,
      });

      return mapProviderRecord(saved);
    },

    async deleteProviderSetting(provider: ConfigurableAiProviderId): Promise<boolean> {
      try {
        await prisma.aiProviderSetting.delete({
          where: { provider },
        });
        return true;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
          return false;
        }
        throw error;
      }
    },

    async updateTestResult(input: UpdateProviderTestResultInput): Promise<void> {
      await prisma.aiProviderSetting.upsert({
        where: { provider: input.provider },
        create: {
          provider: input.provider,
          enabled: true,
          lastTestedAt: input.lastTestedAt,
          lastTestStatus: input.lastTestStatus,
          lastTestMessage: input.lastTestMessage,
        },
        update: {
          lastTestedAt: input.lastTestedAt,
          lastTestStatus: input.lastTestStatus,
          lastTestMessage: input.lastTestMessage,
        },
      });
    },
  };
}
