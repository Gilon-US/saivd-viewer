"use client";

import {useCallback, useEffect, useState} from "react";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {formatUsd} from "@/lib/commerce/money";

type Line = {
  id: string;
  owner_id: string;
  seller_cents: number;
  reserve_cents: number;
  payable_cents: number;
  status: string;
  bank_reference: string | null;
  payout?: {accountName?: string | null; routingLast4?: string | null; accountLast4?: string | null; screeningStatus?: string; details?: {routingNumber?: string; accountNumber?: string} | null} | null;
};

export function OpsSettlementPanel() {
  const [period, setPeriod] = useState("");
  const [status, setStatus] = useState<string>("");
  const [holdUntil, setHoldUntil] = useState<string | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refs, setRefs] = useState<Record<string, string>>({});
  const [feeOwner, setFeeOwner] = useState("");
  const [feeBps, setFeeBps] = useState("2000");

  const load = useCallback(async (periodId?: string) => {
    const qs = periodId ? `?period=${periodId}` : "";
    const body = await fetch(`/api/admin/commerce/settlement${qs}`).then((r) => r.json());
    if (!body.success) throw new Error(body.error?.message || "Could not load settlement");
    setPeriod(body.data.period?.id || periodId || "");
    setStatus(body.data.period?.status || "open");
    setHoldUntil(body.data.period?.hold_until || null);
    setLines(body.data.lines || []);
  }, []);

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load settlement"));
  }, [load]);

  async function act(payload: Record<string, unknown>) {
    setError(null);
    const body = await fetch("/api/admin/commerce/settlement", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(payload),
    }).then((r) => r.json());
    if (!body.success) {
      setError(body.error?.message || "Action failed");
      return;
    }
    await load(period);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">License settlement</h2>
        <p className="text-sm text-gray-600 dark:text-gray-300">UTC month, 14-day hold, $25 floor. Approve, send the bank wire, then a second staff member marks paid.</p>
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Input className="w-40" value={period} onChange={(e) => setPeriod(e.target.value)} placeholder="YYYY-MM" />
        <Button type="button" variant="outline" onClick={() => load(period)}>
          Load
        </Button>
        <Button type="button" onClick={() => act({action: "build", periodId: period})}>
          Build period
        </Button>
        <Button type="button" variant="outline" onClick={() => act({action: "approve", periodId: period})}>
          Approve
        </Button>
      </div>
      <p className="text-sm">
        Status: {status || "none"}
        {holdUntil ? ` · hold until ${new Date(holdUntil).toUTCString()}` : ""}
      </p>
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-gray-50 text-left dark:bg-gray-800">
              <th className="p-2">Seller</th>
              <th className="p-2">Payable</th>
              <th className="p-2">Bank</th>
              <th className="p-2">Status</th>
              <th className="p-2">Wire</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => (
              <tr key={line.id} className="border-b align-top">
                <td className="p-2 font-mono text-xs">{line.owner_id}</td>
                <td className="p-2">{formatUsd(line.payable_cents)}</td>
                <td className="p-2 text-xs">
                  {line.payout?.accountName || "No profile"}
                  <div>
                    {line.payout?.details?.routingNumber || line.payout?.routingLast4} / {line.payout?.details?.accountNumber || line.payout?.accountLast4}
                  </div>
                  <div>Screening: {line.payout?.screeningStatus || "pending"}</div>
                  <Button type="button" size="sm" variant="outline" className="mt-1" onClick={() => act({action: "screen", ownerId: line.owner_id, status: "clear"})}>
                    Mark clear
                  </Button>
                </td>
                <td className="p-2">{line.status}</td>
                <td className="p-2 space-y-1">
                  <Input value={refs[line.id] || ""} onChange={(e) => setRefs({...refs, [line.id]: e.target.value})} placeholder="Bank reference" />
                  <Button type="button" size="sm" onClick={() => act({action: "mark_paid", lineId: line.id, bankReference: refs[line.id] || ""})}>
                    Mark paid
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        <Input className="w-72" placeholder="Seller user id" value={feeOwner} onChange={(e) => setFeeOwner(e.target.value)} />
        <Input className="w-32" placeholder="Fee bps" value={feeBps} onChange={(e) => setFeeBps(e.target.value)} />
        <Button type="button" variant="outline" onClick={() => act({action: "fee", ownerId: feeOwner, saivdFeeBps: feeBps === "" ? null : Number(feeBps)})}>
          Override SAIVD fee
        </Button>
      </div>
    </div>
  );
}
