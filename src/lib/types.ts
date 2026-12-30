export interface Party {
  id: string;
  name: string;
  commissionPerBagPaise: bigint;
  createdAt: string;
  updatedAt: string;
  qualityNote: string | null;
}

export interface BrokeryEntry {
  id: string;
  partyId: string;
  partyName: string;
  partyDeleted: boolean;
  bags: number;
  ratePaise: bigint;
  commissionPerBagPaise: bigint;
  totalAmountPaise: bigint;
  totalBrokeryPaise: bigint;
  createdAt: string; // ISO
  updatedAt: string; // ISO
  qualityNote: string | null;
  remarks: string;
  partyQualityNote: string | null;
  buyer: string;
  qualityName: string | null;
}

export interface Quality {
  id: string;
  name: string;
}

export interface RecoverySummary {
  partyId: string;
  partyName: string;
  partyDeleted: boolean;
  totalBrokeryPaise: bigint;
  totalPaidPaise: bigint;
  totalDiscountPaise: bigint;
  balancePaise: bigint;
}

export interface RecoveryRecord {
  id: string;
  partyId: string;
  amountPaise: bigint;
  discountPaise: bigint;
  discountPercent: string | null;
  paidAt: string;
}

export interface PartySummary {
  partyId: string;
  partyName: string;
  partyDeleted: boolean;
  entryCount: number;
  totalBags: number;
  totalAmountPaise: bigint;
  totalBrokeryPaise: bigint;
}

export interface HistorySummary {
  totalCount: number;
  totalBags: number;
  totalAmountPaise: bigint;
  totalBrokeryPaise: bigint;
}

export const emptyHistorySummary: HistorySummary = {
  totalCount: 0,
  totalBags: 0,
  totalAmountPaise: 0n,
  totalBrokeryPaise: 0n,
};

export interface AdminUser {
  id: string;
  email: string;
  role: string;
  status: string;
  createdAt: string;
  archivedAt: string | null;
}
