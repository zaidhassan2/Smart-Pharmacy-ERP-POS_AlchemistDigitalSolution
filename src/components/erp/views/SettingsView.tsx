import { useState } from "react";
import { Settings, Bell, Building, Receipt, Save, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import type { PharmacySettings } from "@/types/pharmacy";

interface SettingsViewProps {
  settings: PharmacySettings;
  onUpdateSettings: (newSettings: PharmacySettings) => void;
}

export function SettingsView({ settings, onUpdateSettings }: SettingsViewProps) {
  const [activeTab, setActiveTab] = useState<"general" | "alerts" | "receipt">("general");
  const [form, setForm] = useState<PharmacySettings>({ ...settings });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(form);
    toast.success("Pharmacy configuration and alert thresholds saved.");
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Pharmacy Settings & Configuration
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            DRAP licensing parameters, alert lead times, receipt customization, and currency
            settings.
          </p>
        </div>

        {/* Sub-tab navigation */}
        <div className="flex gap-1 rounded-xl border border-slate-200 bg-white p-1">
          <Button
            size="sm"
            variant={activeTab === "general" ? "secondary" : "ghost"}
            onClick={() => setActiveTab("general")}
            className="rounded-lg text-xs font-bold"
          >
            Pharmacy Profile
          </Button>
          <Button
            size="sm"
            variant={activeTab === "alerts" ? "secondary" : "ghost"}
            onClick={() => setActiveTab("alerts")}
            className="rounded-lg text-xs font-bold"
          >
            Alert Thresholds
          </Button>
          <Button
            size="sm"
            variant={activeTab === "receipt" ? "secondary" : "ghost"}
            onClick={() => setActiveTab("receipt")}
            className="rounded-lg text-xs font-bold"
          >
            Receipt & Invoicing
          </Button>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card space-y-6"
      >
        {/* 1. GENERAL PHARMACY PROFILE */}
        {activeTab === "general" && (
          <div className="space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900 border-b pb-2">
              Business & Regulatory Profile
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-semibold text-slate-700">Clinical Pharmacy Name</label>
                <Input
                  value={form.pharmacyName}
                  onChange={(e) => setForm({ ...form, pharmacyName: e.target.value })}
                  className="mt-1 h-9 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">
                  DRAP Drug Sale License #
                </label>
                <Input
                  value={form.licenseNumber}
                  onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                  className="mt-1 h-9 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">
                  National Tax Number (NTN)
                </label>
                <Input
                  value={form.ntnNumber}
                  onChange={(e) => setForm({ ...form, ntnNumber: e.target.value })}
                  className="mt-1 h-9 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">
                  Supervising Pharmacist In-Charge
                </label>
                <Input
                  value={form.ownerName}
                  onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">
                  Official Phone Helpline
                </label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Operational Currency</label>
                <Input
                  disabled
                  value="PKR (Pakistani Rupee - Rs.)"
                  className="mt-1 h-9 rounded-xl bg-slate-50 font-bold"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700">
                Physical Pharmacy Address
              </label>
              <Input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
          </div>
        )}

        {/* 2. ALERT CONFIGURATION */}
        {activeTab === "alerts" && (
          <div className="space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900 border-b pb-2">
              Expiry & Low-Stock Lead Times
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-semibold text-slate-700">
                  Default Expiry Warning Horizon
                </label>
                <select
                  value={form.defaultExpiryAlertDays}
                  onChange={(e) =>
                    setForm({ ...form, defaultExpiryAlertDays: Number(e.target.value) })
                  }
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-semibold"
                >
                  <option value={7}>7 Days Lead Time (Urgent)</option>
                  <option value={15}>15 Days Lead Time</option>
                  <option value={30}>30 Days Lead Time (Standard Recommended)</option>
                  <option value={60}>60 Days Lead Time</option>
                  <option value={90}>90 Days Lead Time (Early Distributor Return)</option>
                </select>
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Batches under this threshold show in warning alerts.
                </span>
              </div>
              <div>
                <label className="block font-semibold text-slate-700">
                  Global Minimum Stock Threshold
                </label>
                <Input
                  type="number"
                  value={form.globalLowStockThreshold}
                  onChange={(e) =>
                    setForm({ ...form, globalLowStockThreshold: Number(e.target.value) })
                  }
                  className="mt-1 h-9 rounded-xl font-bold"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Default minimum units before reorder notification triggers.
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.enableFefoEnforcement}
                  onChange={(e) => setForm({ ...form, enableFefoEnforcement: e.target.checked })}
                  className="rounded text-brand-blue"
                />
                <span className="font-semibold text-slate-800">
                  Strictly enforce FEFO dispatch order during retail sales
                </span>
              </label>
            </div>
          </div>
        )}

        {/* 3. RECEIPT & INVOICING */}
        {activeTab === "receipt" && (
          <div className="space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900 border-b pb-2">
              Thermal Cash Memo & Printing
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-semibold text-slate-700">Invoice Number Prefix</label>
                <Input
                  value={form.invoicePrefix}
                  onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
                  className="mt-1 h-9 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">
                  General Sales Tax (GST %)
                </label>
                <Input
                  type="number"
                  value={form.taxRate}
                  onChange={(e) => setForm({ ...form, taxRate: Number(e.target.value) })}
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700">
                Receipt Footer Disclaimer
              </label>
              <Input
                value={form.receiptFooterNote}
                onChange={(e) => setForm({ ...form, receiptFooterNote: e.target.value })}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
          </div>
        )}

        <div className="border-t border-slate-200 pt-4 flex justify-end">
          <Button
            type="submit"
            className="rounded-xl bg-brand-blue hover:bg-deep-blue text-white text-xs font-bold"
          >
            <Save className="size-4 mr-1.5" /> Save Configuration
          </Button>
        </div>
      </form>
    </div>
  );
}
