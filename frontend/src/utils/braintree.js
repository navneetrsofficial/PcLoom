/**
 * Official Braintree Web Drop-in SDK Loader & Wrapper.
 * Strictly supports Braintree Sandbox tokens issued by the PcLoom backend.
 */

const BRAINTREE_DROPIN_SCRIPT_URL =
  'https://js.braintreegateway.com/web/dropin/1.48.0/js/dropin.min.js';

let scriptLoadPromise = null;

/**
 * Safely load the official Braintree Web Drop-in JS SDK once.
 */
export function loadBraintreeDropinScript() {
  if (typeof window !== 'undefined' && window.braintree?.dropin) {
    return Promise.resolve(window.braintree.dropin);
  }

  if (scriptLoadPromise) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${BRAINTREE_DROPIN_SCRIPT_URL}"]`);
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.braintree?.dropin) {
          resolve(window.braintree.dropin);
        } else {
          scriptLoadPromise = null;
          reject(new Error('Braintree Drop-in SDK loaded without window.braintree.dropin.'));
        }
      });
      existing.addEventListener('error', () => {
        scriptLoadPromise = null;
        reject(new Error('Failed to load Braintree Drop-in SDK script.'));
      });
      return;
    }

    const script = document.createElement('script');
    script.src = BRAINTREE_DROPIN_SCRIPT_URL;
    script.async = true;

    const timeoutId = window.setTimeout(() => {
      scriptLoadPromise = null;
      reject(new Error('Timed out while loading Braintree Drop-in SDK. Please retry.'));
    }, 15000);

    script.onload = () => {
      window.clearTimeout(timeoutId);
      if (window.braintree?.dropin) {
        resolve(window.braintree.dropin);
      } else {
        scriptLoadPromise = null;
        reject(new Error('Braintree SDK loaded, but dropin is unavailable.'));
      }
    };

    script.onerror = () => {
      window.clearTimeout(timeoutId);
      script.remove();
      scriptLoadPromise = null;
      reject(new Error('Failed to load Braintree Drop-in SDK. Please verify network access.'));
    };

    document.body.appendChild(script);
  });

  return scriptLoadPromise;
}

/**
 * Mount the Braintree Web Drop-in UI into the given DOM container.
 */
export async function createBraintreeDropin({ clientToken, container }) {
  if (!clientToken || !container) {
    throw new Error('Missing client token or mount container for Braintree Drop-in.');
  }

  const dropin = await loadBraintreeDropinScript();
  return new Promise((resolve, reject) => {
    dropin.create(
      {
        authorization: clientToken,
        container,
      },
      (err, instance) => {
        if (err) {
          reject(new Error(err.message || 'Unable to initialize Braintree payment form.'));
          return;
        }
        resolve(instance);
      }
    );
  });
}

/**
 * Request a tokenized payment_method_nonce from the mounted Drop-in instance.
 */
export function requestBraintreePaymentNonce(dropinInstance) {
  if (!dropinInstance) {
    return Promise.reject(new Error('Braintree payment form is not ready yet.'));
  }
  return new Promise((resolve, reject) => {
    dropinInstance.requestPaymentMethod((err, payload) => {
      if (err) {
        reject(new Error(err.message || 'Please enter valid card/payment details.'));
        return;
      }
      if (!payload?.nonce) {
        reject(new Error('Braintree did not return a payment method nonce.'));
        return;
      }
      resolve(payload);
    });
  });
}
