export type ProductId =
  | 'rokok'
  | 'kopi'
  | 'mie'
  | 'minuman'
  | 'snack'
  | 'roti'
  | 'es'
  | 'baterai';

export interface ProductDef {
  id: ProductId;
  command: string;
  name: string;
  shortLabel: string;
  price: number;
  zoneLabel: string;
  shelfWaypointId: string;
  accentHex: string;
  colorNum: number;
  aliases: string[];
}

export const PRODUCT_CATALOG: Record<ProductId, ProductDef> = {
  rokok: {
    id: 'rokok',
    command: '@rokok',
    name: 'Rokok Filter 16',
    shortLabel: 'Rokok',
    price: 32000,
    zoneLabel: 'Rak Belakang Kasir',
    shelfWaypointId: 'shelf_rokok',
    accentHex: '#ef4444',
    colorNum: 0xef4444,
    aliases: ['rokok', 'udud', 'sebat', 'surya', 'sampoerna', 'mild', 'marlboro', 'kretek', 'djarum'],
  },
  kopi: {
    id: 'kopi',
    command: '@kopi',
    name: 'Kopi Susu Gula Aren',
    shortLabel: 'Kopi',
    price: 15000,
    zoneLabel: 'Pojok Kopi',
    shelfWaypointId: 'shelf_kopi',
    accentHex: '#b45309',
    colorNum: 0xb45309,
    aliases: ['kopi', 'coffee', 'kopsus', 'kapal', 'americano', 'latte', 'eskopi', 'ngopi'],
  },
  mie: {
    id: 'mie',
    command: '@mie',
    name: 'Mie Goreng Spesial',
    shortLabel: 'Mie Instan',
    price: 4500,
    zoneLabel: 'Rak Gondola Tengah',
    shelfWaypointId: 'shelf_mie',
    accentHex: '#f59e0b',
    colorNum: 0xf59e0b,
    aliases: ['mie', 'mi', 'indomie', 'mieinstan', 'popmie', 'bakmi', 'sarimi', 'supermi'],
  },
  minuman: {
    id: 'minuman',
    command: '@minuman',
    name: 'Minuman Dingin Botol',
    shortLabel: 'Minuman',
    price: 7000,
    zoneLabel: 'Kulkas Kaca',
    shelfWaypointId: 'shelf_minuman',
    accentHex: '#0ea5e9',
    colorNum: 0x0ea5e9,
    aliases: ['minuman', 'minum', 'air', 'aqua', 'mineral', 'teh', 'pucuk', 'cola', 'sprite', 'fanta', 'susu', 'pocari'],
  },
  snack: {
    id: 'snack',
    command: '@snack',
    name: 'Keripik & Ciki Renyah',
    shortLabel: 'Snack',
    price: 11500,
    zoneLabel: 'Rak Gondola Snack',
    shelfWaypointId: 'shelf_snack',
    accentHex: '#ec4899',
    colorNum: 0xec4899,
    aliases: ['snack', 'ciki', 'chiki', 'keripik', 'lays', 'chitato', 'jajan', 'cemilan', 'wafer', 'biskuit', 'oreo'],
  },
  roti: {
    id: 'roti',
    command: '@roti',
    name: 'Roti Cokelat Keju',
    shortLabel: 'Roti',
    price: 13000,
    zoneLabel: 'Etalase Roti',
    shelfWaypointId: 'shelf_roti',
    accentHex: '#eab308',
    colorNum: 0xeab308,
    aliases: ['roti', 'sariroti', 'bread', 'donat', 'kue', 'sandwich', 'cokelat'],
  },
  es: {
    id: 'es',
    command: '@es',
    name: 'Es Krim Cone Vanila',
    shortLabel: 'Es Krim',
    price: 9500,
    zoneLabel: 'Freezer Es Krim',
    shelfWaypointId: 'shelf_es',
    accentHex: '#06b6d4',
    colorNum: 0x06b6d4,
    aliases: ['es', 'eskrim', 'icecream', 'esbatu', 'cornetto', 'magnum', 'aice', 'walls'],
  },
  baterai: {
    id: 'baterai',
    command: '@baterai',
    name: 'Baterai & Korek Api',
    shortLabel: 'Baterai/Korek',
    price: 18000,
    zoneLabel: 'Rak Kebutuhan Harian',
    shelfWaypointId: 'shelf_baterai',
    accentHex: '#22c55e',
    colorNum: 0x22c55e,
    aliases: ['baterai', 'batre', 'korek', 'gas', 'sabun', 'odol', 'tisu', 'permen'],
  },
};

export const PRODUCT_LIST: ProductDef[] = Object.values(PRODUCT_CATALOG);

export interface ParsedOrderMatch {
  product: ProductDef;
  matchedToken: string;
}

export function parseChatOrder(
  message: string,
  allowPlainKeywords = false,
): ParsedOrderMatch | null {
  if (!message) return null;
  const normalized = message.toLowerCase().trim();

  // 1. Check explicit @command mentions first (e.g. "bang @rokok dong", "@kopi")
  const atMatches = normalized.match(/@([a-z0-9_]+)/g);
  if (atMatches) {
    for (const token of atMatches) {
      const cleanToken = token.slice(1);
      for (const product of PRODUCT_LIST) {
        if (
          product.id === cleanToken ||
          product.aliases.some((alias) => cleanToken === alias || cleanToken.startsWith(alias))
        ) {
          return { product, matchedToken: token };
        }
      }
    }
  }

  // 2. Optional plain keyword fallback (if enabled by streamer)
  if (allowPlainKeywords) {
    const words = normalized.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
    for (const word of words) {
      for (const product of PRODUCT_LIST) {
        if (product.id === word || product.aliases.includes(word)) {
          return { product, matchedToken: `@${product.id}` };
        }
      }
    }
  }

  return null;
}

export function formatRupiah(amount: number): string {
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

export type TikTokConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';

export type ServerToClientEvent =
  | {
      type: 'tiktok:status';
      status: TikTokConnectionState;
      uniqueId: string;
      roomId?: string;
      message?: string;
    }
  | {
      type: 'tiktok:order';
      id: string;
      username: string;
      nickname: string;
      productId: ProductId;
      rawComment: string;
      matchedToken: string;
      timestamp: number;
    }
  | {
      type: 'tiktok:gift';
      id: string;
      username: string;
      nickname: string;
      giftName: string;
      diamondCount: number;
      repeatCount: number;
      productId: ProductId;
      timestamp: number;
    }
  | {
      type: 'tiktok:like';
      username: string;
      count: number;
      totalLikes: number;
      timestamp: number;
    }
  | {
      type: 'tiktok:join';
      username: string;
      nickname: string;
      timestamp: number;
    }
  | {
      type: 'tiktok:social';
      username: string;
      action: 'follow' | 'share';
      timestamp: number;
    }
  | {
      type: 'tiktok:stats';
      viewerCount: number;
    };

export type ClientToServerEvent =
  | {
      type: 'tiktok:connect';
      uniqueId: string;
      allowPlainKeywords?: boolean;
    }
  | {
      type: 'tiktok:disconnect';
    }
  | {
      type: 'tiktok:config';
      allowPlainKeywords: boolean;
    };
