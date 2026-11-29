export type PaymentResultKind = 'success' | 'fail';

export const PAYMENT_RESULT_PARAM = 'paymentResult';
export const PAYMENT_MESSAGE_PARAM = 'paymentMessage';
export const PAYMENT_RETURN_PARAM = 'paymentReturn';

const PATH_BASE = 'http://localhost';

function toPath(url: URL) {
  return `${url.pathname}${url.search}${url.hash}`;
}

export function isPaymentResultKind(value: unknown): value is PaymentResultKind {
  return value === 'success' || value === 'fail';
}

export function getSafeReturnPath(value: string | null | undefined, fallback: string) {
  const path = String(value ?? '').trim();

  if (!path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) {
    return fallback;
  }

  return path;
}

export function removePaymentResultParams(path: string) {
  const url = new URL(path, PATH_BASE);
  url.searchParams.delete(PAYMENT_RESULT_PARAM);
  url.searchParams.delete(PAYMENT_MESSAGE_PARAM);
  url.searchParams.delete(PAYMENT_RETURN_PARAM);

  return toPath(url);
}

export function createPaymentResultPath(path: string, kind: PaymentResultKind, message: string) {
  const url = new URL(removePaymentResultParams(path), PATH_BASE);
  url.searchParams.set(PAYMENT_RESULT_PARAM, kind);
  url.searchParams.set(PAYMENT_MESSAGE_PARAM, message);

  return toPath(url);
}

export function getCurrentPaymentReturnPath() {
  return removePaymentResultParams(`${window.location.pathname}${window.location.search}`);
}

export function withPaymentReturnPath(targetUrl: string) {
  const isAbsoluteUrl = /^https?:\/\//.test(targetUrl);
  const url = new URL(targetUrl, window.location.origin);
  url.searchParams.set(PAYMENT_RETURN_PARAM, getCurrentPaymentReturnPath());

  return isAbsoluteUrl ? url.toString() : toPath(url);
}

export function openPaymentResult(kind: PaymentResultKind, message: string) {
  window.location.replace(createPaymentResultPath(getCurrentPaymentReturnPath(), kind, message));
}
