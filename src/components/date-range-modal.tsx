"use client";

import { useState } from "react";
import { daysAgoKey, todayKey } from "@/lib/history-filter";
import { inputClass, Modal, ModalHeader, SmallFilledButton, TextButton } from "./ui";
import { useLanguage } from "./language";

export function DateRangeModal({
  open,
  initialStartKey,
  initialEndKey,
  defaultDaysAgo,
  onCancel,
  onSave,
}: {
  open: boolean;
  initialStartKey?: string;
  initialEndKey?: string;
  defaultDaysAgo: number;
  onCancel: () => void;
  onSave: (startKey: string, endKey: string) => void;
}) {
  const { t } = useLanguage();
  const [start, setStart] = useState(initialStartKey ?? daysAgoKey(defaultDaysAgo));
  const [end, setEnd] = useState(initialEndKey ?? todayKey());

  return (
    <Modal open={open} onClose={onCancel}>
      <ModalHeader title={t("Select date range")} onClose={onCancel} />
      <div className="flex flex-col gap-3">
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-black/60">{t("Start date")}</span>
          <input
            type="date"
            value={start}
            max={end}
            onChange={(e) => setStart(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-black/60">{t("End date")}</span>
          <input
            type="date"
            value={end}
            min={start}
            onChange={(e) => setEnd(e.target.value)}
            className={inputClass}
          />
        </label>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <TextButton onClick={onCancel}>{t("Cancel")}</TextButton>
        <SmallFilledButton
          disabled={start === "" || end === ""}
          onClick={() => onSave(start, end)}
        >
          Apply
        </SmallFilledButton>
      </div>
    </Modal>
  );
}
