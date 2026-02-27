export interface PaymentsService {
  createPaymentIntent(input: {
    amountPence: number;
    currency: 'gbp';
    metadata: Record<string, string>;
  }): Promise<{ id: string; clientSecret: string | null; status: string }>;

  createConnectAccount(input: {
    email?: string;
  }): Promise<{ id: string }>;

  createAccountOnboardingLink(input: {
    accountId: string;
    refreshUrl: string;
    returnUrl: string;
  }): Promise<{ url: string }>;

  constructWebhookEvent(rawBody: Buffer, signature: string): { type: string; data: { object: any } };
}

export const computePlatformFeePence = (totalPence: number, feePercent: number): number => {
  return Math.round(totalPence * feePercent);
};
