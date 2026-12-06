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
    aliases: ['rokok', 'udud', 'sebat', 'surya', 'sampoerna', 'mild', 'marlboro', 'kretek', 'djarum', 'vape', 'pod'],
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
    aliases: ['kopi', 'coffee', 'kopsus', 'kapal', 'americano', 'latte', 'eskopi', 'ngopi', 'matcha'],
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
    aliases: ['mie', 'mi', 'indomie', 'mieinstan', 'popmie', 'bakmi', 'sarimi', 'supermi', 'beras', 'minyak', 'gula', 'telur', 'kecap', 'saos'],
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
    aliases: ['minuman', 'minum', 'air', 'aqua', 'mineral', 'teh', 'pucuk', 'cola', 'sprite', 'fanta', 'susu', 'pocari', 'galon', 'jus', 'sirup'],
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
    aliases: ['snack', 'ciki', 'chiki', 'keripik', 'lays', 'chitato', 'jajan', 'cemilan', 'wafer', 'biskuit', 'oreo', 'permen', 'coklat', 'kacang'],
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
    aliases: ['roti', 'sariroti', 'bread', 'donat', 'kue', 'sandwich', 'bolu', 'bakpao'],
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
    aliases: ['baterai', 'batre', 'korek', 'gas', 'sabun', 'odol', 'tisu', 'shampo', 'parfum', 'pulsa', 'token', 'obat'],
  },
};

export const PRODUCT_LIST: ProductDef[] = Object.values(PRODUCT_CATALOG);

const CUSTOM_PALETTE = [
  '#ef4444',
  '#f59e0b',
  '#10b981',
  '#0ea5e9',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
];

function hashString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function formatItemLabel(rawToken: string): string {
  const spaced = rawToken.replace(/_+/g, ' ').trim();
  if (!spaced) return 'Barang';
  return spaced
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export interface ParsedOrderMatch {
  productId: ProductId;
  itemLabel: string;
  commandText: string;
  price: number;
  accentHex: string;
  isCustom: boolean;
}

export function parseChatOrder(message: string): ParsedOrderMatch | null {
  if (!message) return null;
  const trimmed = message.trim();

  // Match any @namabarang mention (letters, numbers, underscore, min 2 chars)
  const atMatches = trimmed.match(/@([a-zA-Z0-9_]{2,28})/g);
  if (!atMatches || atMatches.length === 0) {
    return null;
  }

  const rawMention = atMatches[0];
  const cleanToken = rawMention.slice(1).toLowerCase();
  const displayLabel = formatItemLabel(cleanToken);
  const commandText = `@${cleanToken}`;

  // 1. Check if the ordered item maps directly to a store shelf category or alias
  for (const product of PRODUCT_LIST) {
    if (
      product.id === cleanToken ||
      product.aliases.some((alias) => cleanToken === alias || cleanToken.includes(alias))
    ) {
      const exactCategory = product.id === cleanToken;
      return {
        productId: product.id,
        itemLabel: exactCategory ? product.shortLabel : displayLabel,
        commandText,
        price: product.price,
        accentHex: product.accentHex,
        isCustom: !exactCategory,
      };
    }
  }

  // 2. Any other custom @namabarang order is accepted and routed to a minimarket shelf
  const h = hashString(cleanToken);
  const mappedShelf = PRODUCT_LIST[h % PRODUCT_LIST.length];
  const customPrice = 5000 + (h % 12) * 2500;
  const accentHex = CUSTOM_PALETTE[h % CUSTOM_PALETTE.length];

  return {
    productId: mappedShelf.id,
    itemLabel: displayLabel,
    commandText,
    price: customPrice,
    accentHex,
    isCustom: true,
  };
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
      itemLabel: string;
      commandText: string;
      price: number;
      accentHex: string;
      isCustom: boolean;
      rawComment: string;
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
      itemLabel: string;
      commandText: string;
      price: number;
      accentHex: string;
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
    }
  | {
      type: 'tiktok:disconnect';
    };
