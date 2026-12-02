import dns from 'node:dns';
import { execFileSync } from 'node:child_process';
import mongoose from 'mongoose';
import { env } from './env.js';

let isConnected = false;

function discoverOsDnsServer(): string | null {
  try {
    const out = execFileSync('nslookup', ['localhost'], {
      encoding: 'utf8',
      timeout: 3000,
    });
    const match = out.match(/Address:\s*([0-9]+\.[0-9]+\.[0-9]+\.[0-9]+)/);
    const ip = match?.[1];
    if (ip && ip !== '127.0.0.1' && ip !== '0.0.0.0') {
      return ip;
    }
  } catch {
    // Ignore if nslookup is unavailable
  }
  return null;
}

function applyWindowsDnsWorkaroundIfNeeded(uri: string): boolean {
  if (!uri.startsWith('mongodb+srv://')) return false;
  const servers = dns.getServers();
  const onlyLoopback =
    servers.length > 0 && servers.every((s) => s === '127.0.0.1' || s === '::1');
  if (!onlyLoopback) return false;

  const osDns = discoverOsDnsServer();
  if (osDns) {
    dns.setServers([osDns]);
    return true;
  }
  return false;
}

export async function connectDatabase(uriOverride?: string): Promise<void> {
  const uri = uriOverride ?? env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      'Missing MONGODB_URI. Please configure a real MongoDB Atlas URI in backend/.env.'
    );
  }

  if (mongoose.connection.readyState === 1) {
    isConnected = true;
    return;
  }

  mongoose.set('strictQuery', true);
  applyWindowsDnsWorkaroundIfNeeded(uri);

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 20,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('querySrv') && msg.includes('ECONNREFUSED')) {
      const osDns = discoverOsDnsServer();
      if (osDns) {
        dns.setServers([osDns]);
        await mongoose.connect(uri, {
          serverSelectionTimeoutMS: 10000,
          maxPoolSize: 20,
        });
        isConnected = true;
        return;
      }
      throw new Error(
        `${msg}. Node.js DNS resolver could not query MongoDB SRV records. Either switch MONGODB_URI in backend/.env to the standard non-SRV connection string from MongoDB Atlas (Drivers -> Node.js 2.2.12 or later) or configure a non-loopback DNS server.`
      );
    }
    throw err;
  }

  isConnected = true;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
  }
}

export function isDbConnected(): boolean {
  return isConnected && mongoose.connection.readyState === 1;
}
