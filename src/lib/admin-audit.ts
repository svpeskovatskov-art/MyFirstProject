import { randomUUID } from "node:crypto";
import db from "@/lib/db";
import type { AdminSession } from "@/lib/admin-auth";

export const logAdminAction = (input: {
  session: AdminSession;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
}) => {
  db.prepare(
    `
    INSERT INTO admin_audit_log (id, admin_user_id, action, entity_type, entity_id, details_json, created_at)
    VALUES (@id, @adminUserId, @action, @entityType, @entityId, @detailsJson, @createdAt)
  `
  ).run({
    id: randomUUID(),
    adminUserId: input.session.userId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId || null,
    detailsJson: input.details ? JSON.stringify(input.details) : null,
    createdAt: Date.now()
  });
};

export type AdminAuditEntry = {
  id: string;
  admin_user_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details_json: string | null;
  created_at: number;
  admin_username: string;
};

export const listAuditByOrderId = (orderId: string) =>
  db
    .prepare(
      `
      SELECT l.id, l.admin_user_id, l.action, l.entity_type, l.entity_id, l.details_json, l.created_at, u.username as admin_username
      FROM admin_audit_log l
      JOIN admin_users u ON u.id = l.admin_user_id
      WHERE l.entity_type = 'order' AND l.entity_id = ?
      ORDER BY l.created_at DESC
    `
    )
    .all(orderId) as AdminAuditEntry[];
