import { env, authorizeNetConfigured } from '../config/env';
import { ApiError } from '../middleware/error';

const API_URL =
  env.AUTHORIZENET_ENV === 'sandbox'
    ? 'https://apitest.authorize.net/xml/v1/request.api'
    : 'https://api.authorize.net/xml/v1/request.api';

const HOSTED_FORM_URL =
  env.AUTHORIZENET_ENV === 'sandbox'
    ? 'https://test.authorize.net/payment/payment'
    : 'https://accept.authorize.net/payment/payment';

function assertConfigured() {
  if (!authorizeNetConfigured) {
    throw new ApiError(503, 'PAYMENTS_NOT_CONFIGURED', 'Authorize.Net credentials are not configured');
  }
}

async function call<T>(requestName: string, request: Record<string, unknown>): Promise<T> {
  assertConfigured();
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      [requestName]: {
        merchantAuthentication: {
          name: env.AUTHORIZENET_API_LOGIN_ID,
          transactionKey: env.AUTHORIZENET_TRANSACTION_KEY,
        },
        ...request,
      },
    }),
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok || json?.messages?.resultCode !== 'Ok') {
    const message =
      json?.messages?.message?.[0]?.text ??
      json?.transactionResponse?.errors?.[0]?.errorText ??
      `Authorize.Net request failed (${res.status})`;
    throw new ApiError(502, 'PAYMENT_GATEWAY_ERROR', message);
  }
  return json as T;
}

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
  })[char] as string);
}

async function callXml(requestName: string, body: string): Promise<string> {
  assertConfigured();
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/xml' },
    body: `<${requestName} xmlns="AnetApi/xml/v1/schema/AnetApiSchema.xsd">${body}</${requestName}>`,
  });
  const text = await res.text();
  if (!res.ok || !/<resultCode>\s*Ok\s*<\/resultCode>/i.test(text)) {
    const message = text.match(/<text>(.*?)<\/text>/i)?.[1] ?? `Authorize.Net XML request failed (${res.status})`;
    throw new ApiError(502, 'PAYMENT_GATEWAY_ERROR', message);
  }
  return text;
}

function xmlValue(xml: string, tag: string): string | undefined {
  return xml.match(new RegExp(`<${tag}>(.*?)</${tag}>`, 'i'))?.[1];
}

export interface HostedPaymentPage {
  token: string;
  formUrl: string;
}

export async function getHostedPaymentPage(input: {
  orderId: string;
  amount: number;
  bookingCode: string;
  propertyTitle: string;
  customerEmail?: string;
  returnUrl: string;
  cancelUrl: string;
}): Promise<HostedPaymentPage> {
  const response = await call<any>('getHostedPaymentPageRequest', {
    refId: input.orderId,
    transactionRequest: {
      transactionType: 'authCaptureTransaction',
      amount: (input.amount / 100).toFixed(2),
      order: {
        invoiceNumber: input.bookingCode,
        description: input.propertyTitle.slice(0, 255),
      },
      customer: input.customerEmail ? { email: input.customerEmail } : undefined,
    },
    hostedPaymentSettings: {
      setting: [
        {
          settingName: 'hostedPaymentButtonOptions',
          settingValue: JSON.stringify({ text: 'Pay securely' }),
        },
        {
          settingName: 'hostedPaymentPaymentOptions',
          settingValue: JSON.stringify({
            cardCodeRequired: true,
            showCreditCard: true,
            showBankAccount: false,
          }),
        },
        {
          settingName: 'hostedPaymentReturnOptions',
          settingValue: JSON.stringify({
            showReceipt: false,
            url: input.returnUrl,
            cancelUrl: input.cancelUrl,
          }),
        },
        {
          settingName: 'hostedPaymentCustomerOptions',
          settingValue: JSON.stringify({
            showEmail: false,
            requiredEmail: false,
            addPaymentProfile: false,
          }),
        },
        {
          settingName: 'hostedPaymentBillingAddressOptions',
          settingValue: JSON.stringify({ show: true, required: false }),
        },
        {
          settingName: 'hostedPaymentOrderOptions',
          settingValue: JSON.stringify({ show: true, merchantName: 'StayFinder' }),
        },
      ],
    },
  });
  const token = response?.token ?? response?.getHostedPaymentPageResponse?.token;
  if (!token) throw new ApiError(502, 'PAYMENT_GATEWAY_ERROR', 'Authorize.Net did not return a hosted payment token');
  return { token, formUrl: HOSTED_FORM_URL };
}

export async function getTransactionDetails(transactionId: string): Promise<any> {
  const xml = await callXml(
    'getTransactionDetailsRequest',
    `<merchantAuthentication><name>${escapeXml(env.AUTHORIZENET_API_LOGIN_ID)}</name><transactionKey>${escapeXml(env.AUTHORIZENET_TRANSACTION_KEY)}</transactionKey></merchantAuthentication><transId>${escapeXml(transactionId)}</transId>`,
  );
  const transId = xmlValue(xml, 'transId');
  if (!transId) return null;
  return {
    transId,
    responseCode: xmlValue(xml, 'responseCode'),
    transactionStatus: xmlValue(xml, 'transactionStatus'),
    authAmount: xmlValue(xml, 'authAmount'),
    settleAmount: xmlValue(xml, 'settleAmount'),
    order: { invoiceNumber: xmlValue(xml, 'invoiceNumber') },
    accountNumber: xmlValue(xml, 'accountNumber'),
  };
}

export async function getUnsettledTransactions(): Promise<any[]> {
  const response = await call<any>('getUnsettledTransactionListRequest', {});
  const transactions =
    response?.transactions ??
    response?.unsettledTransactionListResponse?.transactions?.transaction ??
    response?.unsettledTransactionListResponse?.transactions ??
    [];
  return Array.isArray(transactions) ? transactions : [transactions];
}

export async function getSettledTransactions(from: Date, to: Date): Promise<any[]> {
  const batchesResponse = await call<any>('getSettledBatchListRequest', {
    firstSettlementDate: from.toISOString(),
    lastSettlementDate: to.toISOString(),
  });
  const batches =
    batchesResponse?.batchList ??
    batchesResponse?.batchListResponse?.batchList?.batch ??
    batchesResponse?.batchListResponse?.batchList ??
    [];
  const batchList = Array.isArray(batches) ? batches : [batches];
  const allTransactions: any[] = [];
  for (const batch of batchList) {
    const batchId = String(batch?.batchId ?? '');
    if (!batchId) continue;
    const response = await call<any>('getTransactionListRequest', { batchId });
    const transactions =
      response?.transactions ??
      response?.transactionListResponse?.transactions?.transaction ??
      response?.transactionListResponse?.transactions ??
      [];
    allTransactions.push(...(Array.isArray(transactions) ? transactions : [transactions]));
  }
  return allTransactions;
}

export async function refundTransaction(input: {
  transactionId: string;
  amount: number;
  cardNumberLast4: string;
}): Promise<{ transactionId: string }> {
  const response = await call<any>('createTransactionRequest', {
    refId: `refund_${input.transactionId.slice(-12)}`,
    transactionRequest: {
      transactionType: 'refundTransaction',
      amount: (input.amount / 100).toFixed(2),
      payment: {
        creditCard: {
          cardNumber: input.cardNumberLast4,
          expirationDate: 'XXXX',
        },
      },
      refTransId: input.transactionId,
    },
  });
  const transaction = response?.transactionResponse;
  if (transaction?.responseCode !== '1' || !transaction?.transId) {
    throw new ApiError(502, 'PAYMENT_GATEWAY_ERROR', transaction?.errors?.[0]?.errorText ?? 'Authorize.Net refund failed');
  }
  return { transactionId: transaction.transId };
}

export function verifyWebhookSignature(rawBody: string | Buffer, signature: string | undefined): boolean {
  if (!signature || !env.AUTHORIZENET_SIGNATURE_KEY) return false;
  const crypto = require('crypto') as typeof import('crypto');
  const expected = `sha512=${crypto.createHmac('sha512', env.AUTHORIZENET_SIGNATURE_KEY).update(rawBody).digest('hex')}`;
  const actual = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  return actual.length === wanted.length && crypto.timingSafeEqual(actual, wanted);
}
