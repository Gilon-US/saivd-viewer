import {bankFieldIssues, bankFieldsReady} from "@/lib/commerce/bank-format";

describe("bank field format", () => {
  it("lists the required formats when the payout fields are empty", () => {
    expect(bankFieldIssues({accountName: "", routingNumber: "", accountNumber: ""})).toEqual([
      "Account name: at least 2 characters",
      "Routing number: exactly 9 digits",
      "Account number: 4 to 17 digits",
    ]);
  });

  it("reports a short routing number with the current digit count", () => {
    expect(bankFieldIssues({accountName: "test", routingNumber: "1234567", accountNumber: "123456"})).toEqual([
      "Routing number: exactly 9 digits (currently 7)",
    ]);
    expect(bankFieldsReady({accountName: "test", routingNumber: "123456789", accountNumber: "123456"})).toBe(true);
  });
});
