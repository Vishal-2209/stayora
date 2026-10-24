// Razorpay Standard Checkout: browser side.
//
// Only the KEY_ID reaches the browser (via VITE_RAZORPAY_KEY_ID). The secret
// stays on the server: it is used there to create orders and to verify the
// payment signature, and is never bundled into this file.

export const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID || '';

const SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

let scriptPromise = null;

/**
 * Loads checkout.js once and caches the promise so parallel clicks don't
 * inject the script twice. Resolves false when the CDN is unreachable.
 */
export function loadRazorpayScript() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      scriptPromise = null; // allow a retry on the next attempt
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return scriptPromise;
}

/**
 * Opens the Razorpay modal for an order the backend already created.
 *
 * `order`      → { order_id, amount (paise), currency } from /billing/create-order/
 * `user`       → { name, email, contact } for prefill (all optional)
 * `onVerify`   → async (paymentResponse) => void: POST the three signature
 *                fields to /billing/verify-payment/. Throwing here resolves the
 *                promise as an error, so a failed verification never looks like
 *                a successful payment.
 *
 * Resolves to one of:
 *   { status: 'success' }
 *   { status: 'cancelled' }                        modal dismissed by user
 *   { status: 'failed', message }                  gateway reported a failure
 *   { status: 'error',   message }                 could not open / verify
 */
export async function openRazorpayCheckout({ order, user = {}, description, onVerify }) {
  if (!RAZORPAY_KEY_ID) {
    return { status: 'error', message: 'Payment key is not configured.' };
  }

  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    return {
      status: 'error',
      message: 'Could not load the payment gateway. Check your connection and try again.',
    };
  }

  return new Promise((resolve) => {
    const rzp = new window.Razorpay({
      key: RAZORPAY_KEY_ID,
      order_id: order.order_id,
      amount: order.amount,          // paise: server derived this, not the browser
      currency: order.currency || 'INR',
      name: 'Stayora',
      description: description || 'Plan subscription',
      prefill: {
        name: user.name || '',
        email: user.email || '',
        contact: user.contact || '',
      },
      theme: { color: '#1E62DE' },
      modal: {
        // User closed the dialog: nothing was charged.
        ondismiss: () => resolve({ status: 'cancelled' }),
      },
      handler: async (response) => {
        try {
          await onVerify?.(response);
          resolve({ status: 'success', response });
        } catch (err) {
          const data = err?.response?.data;
          resolve({
            status: 'error',
            message: data?.error || 'Payment was received but could not be verified.',
          });
        }
      },
    });

    rzp.on('payment.failed', (response) => {
      resolve({
        status: 'failed',
        message: response?.error?.description || 'Payment failed. Please try again.',
      });
    });

    rzp.open();
  });
}
