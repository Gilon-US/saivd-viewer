export default function ViewerTermsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">SAIVD Viewer Terms</h1>
      <p className="mt-4 text-sm leading-relaxed text-gray-700">
        Independent viewer accounts use the same storage plans as creator accounts: Free, Base,
        Standard, and Enterprise, as shown on the pricing page. Paid plans are billed monthly in USD.
        Listed prices are before tax; Stripe Tax adds applicable tax at checkout. A linked gallery
        opened from a creator account is covered by the creator plan and is not billed separately.
        If an account reaches its storage cap, existing files stay available and new stored objects
        are blocked until usage is back under the cap or the plan is upgraded. Enterprise and network
        accounts are arranged with SAIVD and are not processed through Stripe. Unless stated
        otherwise, fees are non-refundable.
      </p>
      <p className="mt-4 text-sm">
        Contact: <a className="text-blue-600" href="mailto:info@saivd.io">info@saivd.io</a>
      </p>
    </div>
  );
}
