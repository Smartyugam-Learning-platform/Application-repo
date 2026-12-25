import { createRemoteJWKSet, jwtVerify } from "jose";
import { serviceConfig } from "./config";

const clientId = serviceConfig.googleClientId;
export const googleConfigured = Boolean(clientId);
const keys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);

type Credential = { credential: string; state: string };
type Identity = {
  initialize(options: {
    client_id: string;
    nonce: string;
    callback: (response: Credential) => void;
  }): void;
  renderButton(
    element: HTMLElement,
    options: {
      text: "signin_with" | "signup_with";
      locale: "en";
      size: "large";
      width: string;
      state: string;
    },
  ): void;
};

let sdk: Promise<Identity> | undefined;
let nonce: string;
const callbacks = new Map<string, (credential: string) => void>();

// Google uses one client per page. Route responses only to the mounted button.
function loadIdentity() {
  if (sdk) return sdk;
  sdk = new Promise<Identity>((resolve, reject) => {
    nonce = crypto.randomUUID();
    const script = document.createElement("script");
    const fail = () => {
      clearTimeout(timeout);
      script.remove();
      sdk = undefined;
      reject(new Error("Google sign-in could not load."));
    };
    const timeout = window.setTimeout(fail, 12000);
    script.src = "https://accounts.google.com/gsi/client?hl=en";
    script.async = true;
    script.onerror = fail;
    script.onload = () => {
      clearTimeout(timeout);
      const id = (
        window as Window & { google?: { accounts?: { id?: Identity } } }
      ).google?.accounts?.id;
      if (!id) return fail();
      try {
        id.initialize({
          client_id: clientId,
          nonce,
          callback: ({ state, credential }) =>
            callbacks.get(state)?.(credential),
        });
        resolve(id);
      } catch {
        fail();
      }
    };
    document.head.appendChild(script);
  });
  return sdk;
}

export async function renderGoogleButton(
  host: HTMLDivElement,
  signIn: boolean,
  receive: (credential: string) => void,
  signal: AbortSignal,
) {
  const id = await loadIdentity();
  if (signal.aborted) return;
  const state = crypto.randomUUID();
  callbacks.set(state, receive);
  let width = 0;
  const render = () => {
    const next = Math.min(400, host.clientWidth);
    if (!next || next === width) return;
    width = next;
    host.replaceChildren();
    id.renderButton(host, {
      text: signIn ? "signin_with" : "signup_with",
      locale: "en",
      size: "large",
      width: String(width),
      state,
    });
  };
  const observer = new ResizeObserver(render);
  signal.addEventListener(
    "abort",
    () => {
      callbacks.delete(state);
      observer.disconnect();
      host.replaceChildren();
    },
    { once: true },
  );
  render();
  observer.observe(host);
}

// Local demo lookup only. Production sessions require independent server verification.
export async function googleProfileKey(credential: string) {
  if (!clientId || !nonce) throw new Error("Missing Google configuration.");
  const { payload } = await jwtVerify(credential, keys, {
    algorithms: ["RS256"],
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: clientId,
    requiredClaims: ["sub", "exp", "iat", "nonce"],
  });
  if (payload.nonce !== nonce || !payload.sub)
    throw new Error("Invalid Google sign-in response.");
  const bytes = new TextEncoder().encode(clientId + "/" + payload.sub);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return (
    "google.demo." +
    Array.from(new Uint8Array(hash), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("")
  );
}
