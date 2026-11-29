// "Got it" receipts: each order message carries a link the recipient can tap to confirm.
const PUBLIC_URL = "https://mybuildertrac.base44.app";

// 48 hex characters of randomness, the shape the orderAck function accepts.
export function newAckToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const ackUrl = (token) => `${PUBLIC_URL}/ack/${token}`;
