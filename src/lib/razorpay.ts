export interface RazorpayCheckoutParams {
  amount: number;
  doctorId?: string;
  doctorName: string;
  serviceName?: string;
  appointmentDate: string;
  startTime: string;
  patientName?: string | null;
  patientEmail?: string | null;
  bookingSource?: string;
}

export interface RazorpayCheckoutResult {
  ok: boolean;
  paymentId?: string;
  orderId?: string;
  cancelled?: boolean;
  needsConfig?: boolean;
  error?: string;
}

interface RazorpayHandlerResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
  };
  theme?: {
    color?: string;
  };
  handler: (response: RazorpayHandlerResponse) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (res: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

let razorpayScriptPromise: Promise<boolean> | null = null;

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      razorpayScriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}

async function parseJsonSafely<T>(res: Response): Promise<T | null> {
  const raw = await res.text();
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function reportPaymentOutcome(
  orderId: string,
  status: 'failed' | 'cancelled',
  reason: string
): Promise<void> {
  try {
    await fetch('/api/payments/record-outcome', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, status, reason }),
    });
  } catch {
    // Best-effort outcome logging
  }
}

export async function processRazorpayCheckout(
  params: RazorpayCheckoutParams
): Promise<RazorpayCheckoutResult> {
  try {
    const orderRes = await fetch('/api/payments/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: params.amount,
        doctorId: params.doctorId,
        doctorName: params.doctorName,
        serviceName: params.serviceName,
        appointmentDate: params.appointmentDate,
        startTime: params.startTime,
        patientName: params.patientName,
        patientEmail: params.patientEmail,
        bookingSource: params.bookingSource,
      }),
    });

    const orderData = await parseJsonSafely<{
      orderId?: string;
      amount?: number;
      currency?: string;
      keyId?: string;
      needsConfig?: boolean;
      error?: string;
    }>(orderRes);

    if (!orderData) {
      return {
        ok: false,
        error:
          'Payment gateway API returned an unexpected response. Please refresh the page and ensure the server is running.',
      };
    }

    if (!orderRes.ok || !orderData.orderId || !orderData.keyId) {
      return {
        ok: false,
        needsConfig: Boolean(orderData.needsConfig),
        error: orderData.error ?? 'Unable to create Razorpay order.',
      };
    }

    const createdOrderId = orderData.orderId;
    const scriptReady = await loadRazorpayCheckoutScript();
    if (!scriptReady || !window.Razorpay) {
      await reportPaymentOutcome(
        createdOrderId,
        'failed',
        'Unable to load Razorpay Checkout SDK.'
      );
      return {
        ok: false,
        error: 'Unable to load Razorpay Checkout SDK. Check your internet connection.',
      };
    }

    const RazorpayCtor = window.Razorpay;

    return await new Promise<RazorpayCheckoutResult>((resolve) => {
      let settled = false;
      const finish = (result: RazorpayCheckoutResult) => {
        if (!settled) {
          settled = true;
          resolve(result);
        }
      };

      const rzp = new RazorpayCtor({
        key: orderData.keyId!,
        amount: orderData.amount ?? Math.round(params.amount * 100),
        currency: orderData.currency ?? 'INR',
        name: 'MEDICARE — AI Appointment Care',
        description: `Consultation with ${params.doctorName} (${params.appointmentDate})`,
        order_id: createdOrderId,
        prefill: {
          name: params.patientName || undefined,
          email: params.patientEmail || undefined,
        },
        theme: {
          color: '#0B6B3A',
        },
        handler: async (response) => {
          try {
            const verifyRes = await fetch('/api/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(response),
            });
            const verifyData = await parseJsonSafely<{
              verified?: boolean;
              paymentId?: string;
              orderId?: string;
              error?: string;
            }>(verifyRes);
            if (!verifyRes.ok || !verifyData?.verified) {
              finish({
                ok: false,
                error:
                  verifyData?.error ?? 'Payment verification failed on server.',
              });
              return;
            }
            finish({
              ok: true,
              paymentId: verifyData.paymentId ?? response.razorpay_payment_id,
              orderId: verifyData.orderId ?? response.razorpay_order_id,
            });
          } catch (err) {
            finish({
              ok: false,
              error:
                err instanceof Error
                  ? err.message
                  : 'Unable to verify Razorpay payment.',
            });
          }
        },
        modal: {
          ondismiss: () => {
            void reportPaymentOutcome(
              createdOrderId,
              'cancelled',
              'Checkout modal closed before completing payment.'
            );
            finish({
              ok: false,
              cancelled: true,
              error: 'Payment was cancelled before confirmation.',
            });
          },
        },
      });

      rzp.on('payment.failed', (failure) => {
        const reason =
          failure?.error?.description ??
          'Payment failed in Razorpay checkout.';
        void reportPaymentOutcome(createdOrderId, 'failed', reason);
        finish({
          ok: false,
          error: reason,
        });
      });

      rzp.open();
    });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Payment initialization error.',
    };
  }
}
