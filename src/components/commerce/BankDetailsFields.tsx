"use client";

import {Input} from "@/components/ui/input";
import {BANK_FIELD_FORMAT, bankFieldIssues, type BankFieldValues} from "@/lib/commerce/bank-format";

export function BankDetailsFields({
  value,
  onChange,
}: {
  value: BankFieldValues;
  onChange: (next: BankFieldValues) => void;
}) {
  const issues = bankFieldIssues(value);
  return (
    <div className="grid gap-2 text-sm">
      <label className="grid gap-1">
        <span>Account name</span>
        <Input
          placeholder="Account name"
          value={value.accountName}
          autoComplete="name"
          onChange={(event) => onChange({...value, accountName: event.target.value})}
        />
        <span className="text-xs text-gray-600">Format: {BANK_FIELD_FORMAT.accountName}</span>
      </label>
      <label className="grid gap-1">
        <span>Routing number</span>
        <Input
          placeholder="Routing number"
          value={value.routingNumber}
          inputMode="numeric"
          autoComplete="off"
          onChange={(event) => onChange({...value, routingNumber: event.target.value})}
        />
        <span className="text-xs text-gray-600">Format: {BANK_FIELD_FORMAT.routingNumber}</span>
      </label>
      <label className="grid gap-1">
        <span>Account number</span>
        <Input
          placeholder="Account number"
          value={value.accountNumber}
          inputMode="numeric"
          autoComplete="off"
          onChange={(event) => onChange({...value, accountNumber: event.target.value})}
        />
        <span className="text-xs text-gray-600">Format: {BANK_FIELD_FORMAT.accountNumber}</span>
      </label>
      {issues.length ? (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-2 text-amber-950">
          <p className="font-medium">Still needed before a licensed link or embedded code can be activated:</p>
          <ul className="mt-1 list-disc pl-5">
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-xs text-gray-700">Bank fields match the required format. Save the bank account to activate Copy.</p>
      )}
    </div>
  );
}
