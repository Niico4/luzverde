import 'server-only';

export const LegalConfig = {
  provider: {
    name: 'Nicolás Garzón',
    domicile: 'Bogotá D.C., Colombia',
    email: 'nicogarzon131@gmail.com',
    address: process.env.LEGAL_CONTACT_ADDRESS?.trim() ?? '',
    phone: process.env.LEGAL_CONTACT_PHONE?.trim() ?? '',
  },
  effectiveDate: '14 de Diciembre de 2026',
  backupRetentionDays: null as number | null,
};
