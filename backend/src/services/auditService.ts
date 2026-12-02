import { AuditLog } from '../models/AuditLog.js';
import type { AuthUser } from '../middleware/auth.js';

const REDACTED_KEYS = new Set([
  'password',
  'passwordHash',
  'token',
  'refreshToken',
  'accessToken',
  'jwt',
  'secret',
  'apiKey',
  'apiSecret',
]);

function sanitizeAuditData(data: unknown): Record<string, unknown> | null {
  if (!data || typeof data !== 'object') return null;
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(data as Record<string, unknown>)) {
    if (REDACTED_KEYS.has(key)) {
      clean[key] = '[REDACTED]';
    } else if (val && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
      clean[key] = sanitizeAuditData(val);
    } else {
      clean[key] = val;
    }
  }
  return clean;
}

export interface RecordAuditParams {
  actor?: AuthUser | { id?: string; email: string; role: string } | null;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  before?: unknown;
  after?: unknown;
  ipAddress?: string;
}

export async function recordAuditLog(params: RecordAuditParams): Promise<void> {
  try {
    await AuditLog.create({
      actorId: params.actor?.id ?? null,
      actorEmail: params.actor?.email ?? 'system@catalogx.local',
      actorRole: params.actor?.role ?? 'system',
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      summary: params.summary,
      before: sanitizeAuditData(params.before),
      after: sanitizeAuditData(params.after),
      ipAddress: params.ipAddress,
    });
  } catch (err) {
    // Audit logging failure should not break primary operation, but must be logged
    console.error('[AuditLog Error]', err);
  }
}
