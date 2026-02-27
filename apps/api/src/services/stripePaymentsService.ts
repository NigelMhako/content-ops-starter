import Stripe from 'stripe';

import { env } from '../env';
import type { PaymentsService } from './payments';

const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
  apiVersion: '2024-06-20',
});

export const stripePaymentsService: PaymentsService = {
  async createPaymentIntent(input) {
    const intent = await stripe.paymentIntents.create({
      amount: input.amountPence,
      currency: input.currency,
      metadata: input.metadata,
      automatic_payment_methods: { enabled: true },
    });

    return { id: intent.id, clientSecret: intent.client_secret, status: intent.status };
  },

  async createConnectAccount(input) {
    const account = await stripe.accounts.create({
      type: 'express',
      email: input.email,
      capabilities: {
        card_payments: { requested: true },
        transfers: { requested: true },
      },
    });

    return { id: account.id };
  },

  async createAccountOnboardingLink(input) {
    const link = await stripe.accountLinks.create({
      account: input.accountId,
      refresh_url: input.refreshUrl,
      return_url: input.returnUrl,
      type: 'account_onboarding',
    });

    return { url: link.url };
  },

  constructWebhookEvent(rawBody, signature) {
    return stripe.webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET);
  },
};
