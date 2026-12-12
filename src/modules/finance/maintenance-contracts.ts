import { z } from 'zod';

export const maintenanceStatusSchema = z.enum(['succeeded', 'unconfirmed']);

export type MaintenanceStatus = z.infer<typeof maintenanceStatusSchema>;
