export type BankFieldValues = {
  accountName: string;
  routingNumber: string;
  accountNumber: string;
};

export const BANK_FIELD_FORMAT = {
  accountName: "at least 2 characters",
  routingNumber: "exactly 9 digits",
  accountNumber: "4 to 17 digits",
} as const;

export function bankFieldIssues(details: BankFieldValues) {
  const accountName = details.accountName.trim();
  const routingNumber = details.routingNumber.replace(/\D/g, "");
  const accountNumber = details.accountNumber.replace(/\D/g, "");
  const issues: string[] = [];
  if (accountName.length < 2) issues.push(`Account name: ${BANK_FIELD_FORMAT.accountName}`);
  if (routingNumber.length !== 9) {
    issues.push(
      routingNumber.length
        ? `Routing number: ${BANK_FIELD_FORMAT.routingNumber} (currently ${routingNumber.length})`
        : `Routing number: ${BANK_FIELD_FORMAT.routingNumber}`,
    );
  }
  if (accountNumber.length < 4 || accountNumber.length > 17) {
    issues.push(
      accountNumber.length
        ? `Account number: ${BANK_FIELD_FORMAT.accountNumber} (currently ${accountNumber.length})`
        : `Account number: ${BANK_FIELD_FORMAT.accountNumber}`,
    );
  }
  return issues;
}

export function bankFieldsReady(details: BankFieldValues) {
  return bankFieldIssues(details).length === 0;
}
