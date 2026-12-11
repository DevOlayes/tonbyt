import { Address, Cell, contractAddress, loadStateInit, WalletContractV3R2, WalletContractV4, WalletContractV5R1, TonClient4 } from "@ton/ton";
import { sha256 } from "@ton/crypto";
import { Buffer } from "buffer";
import nacl from "tweetnacl";

export type TonProofPayload = {
  timestamp: number;
  domain: { lengthBytes: number; value: string };
  signature: string;
  payload: string;
  state_init: string;
};

const WALLET_TG_TRAMPOLINE_HASH = "9149ae51c1e4689710cebf7830297b16acfbadb363a920a537893e7ffeeca768";

async function publicKeyFromWalletTg(address: Address, stateInit: ReturnType<typeof loadStateInit>, network: string): Promise<Buffer | null> {
  try {
    if (stateInit.code?.hash().toString("hex") !== WALLET_TG_TRAMPOLINE_HASH) return null;
    const endpoint = network === "-239" ? "https://mainnet-v4.tonhubapi.com" : network === "-3" ? "https://testnet-v4.tonhubapi.com" : null;
    if (!endpoint) return null;
    const client = new TonClient4({ endpoint });
    const provider = client.provider(address, null);
    const account = await provider.getState();
    if (account.state.type !== "active" || !account.state.code) return null;
    const activeCode = Cell.fromBoc(account.state.code);
    if (activeCode.length !== 1 || activeCode[0].hash().toString("hex") !== WALLET_TG_TRAMPOLINE_HASH) return null;
    const { stack } = await provider.get("get_public_key", []);
    const value = stack.readBigNumber();
    if (value < 0n || value >= (1n << 256n)) return null;
    return Buffer.from(value.toString(16).padStart(64, "0"), "hex");
  } catch {
    return null;
  }
}

function publicKeyFromStateInit(stateInit: ReturnType<typeof loadStateInit>): Buffer | null {
  if (!stateInit.code || !stateInit.data) return null;
  const supported = [
    { wallet: WalletContractV3R2.create({ workchain: 0, publicKey: Buffer.alloc(32) }), version: 3 },
    { wallet: WalletContractV4.create({ workchain: 0, publicKey: Buffer.alloc(32) }), version: 4 },
    { wallet: WalletContractV5R1.create({ workchain: 0, publicKey: Buffer.alloc(32) }), version: 5 },
  ];
  for (const candidate of supported) {
    try {
      if (!candidate.wallet.init.code.equals(stateInit.code)) continue;
      const data = stateInit.data.beginParse();
      if (candidate.version === 5) data.loadBoolean(); // signature authentication enabled
      data.loadUint(32); // seqno
      data.loadUint(32); // wallet id
      return data.loadBuffer(32);
    } catch {
      return null;
    }
  }
  return null;
}

export async function verifyTonProof(input: {
  address: string;
  network: string;
  publicKey?: string;
  proof: TonProofPayload;
  expectedDomain: string;
  expectedNetwork: string;
  expectedPayload: string;
  nowSeconds?: number;
}): Promise<boolean> {
  try {
    const { address, network, publicKey, proof } = input;
    if (network !== input.expectedNetwork || proof.payload !== input.expectedPayload) return false;
    if (!Number.isSafeInteger(proof.timestamp)) return false;
    const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
    if (proof.timestamp > now + 60 || proof.timestamp < now - 600) return false;
    const domainBytes = Buffer.from(proof.domain.value, "utf8");
    if (proof.domain.value !== input.expectedDomain || proof.domain.lengthBytes !== domainBytes.length) return false;
    if (domainBytes.length > 128 || Buffer.byteLength(proof.payload, "utf8") > 128) return false;

    const stateInit = loadStateInit(Cell.fromBase64(proof.state_init).beginParse());
    const wantedAddress = Address.parse(address);
    const derivedAddress = contractAddress(wantedAddress.workChain, stateInit);
    if (!derivedAddress.equals(wantedAddress)) return false;

    // Standard wallets expose a fixed key in StateInit. Telegram's Gram
    // Wallet uses a rotating signing key, so validate its live trampoline
    // account and read the current key through get_public_key().
    const key = publicKeyFromStateInit(stateInit) ?? await publicKeyFromWalletTg(wantedAddress, stateInit, network);
    if (!key || key.length !== 32) return false;
    if (publicKey && (!/^[0-9a-f]{64}$/i.test(publicKey) || !key.equals(Buffer.from(publicKey, "hex")))) return false;

    const workchain = Buffer.alloc(4);
    workchain.writeInt32BE(derivedAddress.workChain, 0);
    const domainLength = Buffer.alloc(4);
    domainLength.writeUInt32LE(domainBytes.length, 0);
    const timestamp = Buffer.alloc(8);
    timestamp.writeBigUInt64LE(BigInt(proof.timestamp), 0);
    const message = Buffer.concat([
      Buffer.from("ton-proof-item-v2/", "utf8"),
      workchain,
      derivedAddress.hash,
      domainLength,
      domainBytes,
      timestamp,
      Buffer.from(proof.payload, "utf8"),
    ]);
    const messageHash = Buffer.from(await sha256(message));
    const fullMessage = Buffer.concat([Buffer.from([0xff, 0xff]), Buffer.from("ton-connect", "utf8"), messageHash]);
    const digest = Buffer.from(await sha256(fullMessage));
    const signature = Buffer.from(proof.signature, "base64");
    return signature.length === 64 && nacl.sign.detached.verify(new Uint8Array(digest), new Uint8Array(signature), new Uint8Array(key));
  } catch {
    return false;
  }
}

export function normalizeTonWalletAddress(address: string): string {
  return Address.parse(address).toRawString();
}
