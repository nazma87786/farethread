# Reviewer guide

1. Open the Lisbon preview. The [15 January 2025 reference](https://api.frankfurter.dev/v2/rate/USD/EUR?date=2025-01-15&providers=ECB) converts USD 80 at 0.97087 to EUR 77.67. Total EUR 412.17. Theo pays Mina EUR 78.89 and Jules pays Mina EUR 59.72. The reference is unsigned.
2. Export the trip. Start a trip with three travellers and EUR settlement. Enter EUR 10 paid by the first person for everyone. Each other traveller owes EUR 3.33. Change the beneficiaries to the other two. Each owes EUR 5.00.
3. Reject a negative amount, duplicate name or empty split. Remove an expense and reload to check persistence.
4. Add a foreign expense. With the rate missing, the total stays pending. Fetch an exact ECB rate or save a manual rate. A weekend fallback with a different date is rejected. Change the settlement currency to clear obsolete rates.
5. Import the saved preview. Review the replacement prompt. Recalculation uses the expenses even if an extra total field was added to the JSON.

## Pending live acceptance

When Primus service is reachable, an authorized operator can generate a quote. Export proof from its rate editor. Import the evidence into a matching trip on a clean device. Verify the Primus status, observation and resulting payments. Test altered rate must reject a changed value. Editing proof data, substituting another pair or changing the signed source must fail before replacing the stored trip. Export the entire trip for a second independent calculation.

The [Vercel diagnostic](https://vercel.com/nazma87786/farethread/8gbJrHLqyDvfD1pQZNBK9H9cqty4) requires dashboard access. It returned init 0 in iad1 on Node 22.24.0, proxy ECONNREFUSED, attestor ECONNREFUSED and attempted false. There is no genuine proof artifact yet. The automated suite covers arithmetic, input validation, invalid evidence and access denial.
