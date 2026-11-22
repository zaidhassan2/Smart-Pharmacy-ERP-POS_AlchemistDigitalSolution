import { Mail, Phone, MapPin } from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";

interface LandingFooterProps {
  onOpenApp: (view?: string) => void;
}

export function LandingFooter({ onOpenApp }: LandingFooterProps) {
  return (
    <footer className="border-t border-slate-200 bg-white py-14 text-slate-600">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5">
          {/* Brand Info */}
          <div className="lg:col-span-2">
            <BrandLogo size="md" />
            <p className="mt-3.5 max-w-sm text-xs leading-relaxed text-slate-600">
              Smarter Pharmacy Management. Simplified. Manage medicines, multi-batch inventory,
              supplier procurement, FEFO counter sales, and clinical pharmacy operations from one
              unified platform.
            </p>
            <div className="mt-5 space-y-1.5 text-xs text-slate-500">
              <p className="flex items-center gap-2">
                <MapPin className="size-3.5 text-brand-blue" />
                <span>Gulberg III, Lahore, Punjab, Pakistan</span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="size-3.5 text-brand-blue" />
                <span>+92 42 3589 1234 (Office Helpline)</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="size-3.5 text-brand-blue" />
                <span>contact@mediflow.com</span>
              </p>
            </div>
          </div>

          {/* Product Navigation */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Core Modules
            </h4>
            <ul className="mt-4 space-y-2 text-xs">
              <li>
                <button
                  onClick={() => onOpenApp("inventory")}
                  className="hover:text-brand-blue transition"
                >
                  Medicine Inventory
                </button>
              </li>
              <li>
                <button
                  onClick={() => onOpenApp("batches")}
                  className="hover:text-brand-blue transition"
                >
                  Batch & Expiry
                </button>
              </li>
              <li>
                <button
                  onClick={() => onOpenApp("pos")}
                  className="hover:text-brand-blue transition"
                >
                  Point of Sale (POS)
                </button>
              </li>
              <li>
                <button
                  onClick={() => onOpenApp("ai-invoice")}
                  className="hover:text-brand-blue transition"
                >
                  AI Invoice Scanning
                </button>
              </li>
              <li>
                <button
                  onClick={() => onOpenApp("purchase-orders")}
                  className="hover:text-brand-blue transition"
                >
                  Purchase Orders
                </button>
              </li>
              <li>
                <button
                  onClick={() => onOpenApp("suppliers")}
                  className="hover:text-brand-blue transition"
                >
                  Supplier Directory
                </button>
              </li>
            </ul>
          </div>

          {/* Management & Reports */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Operations
            </h4>
            <ul className="mt-4 space-y-2 text-xs">
              <li>
                <button
                  onClick={() => onOpenApp("alerts")}
                  className="hover:text-brand-blue transition"
                >
                  Alerts Center
                </button>
              </li>
              <li>
                <button
                  onClick={() => onOpenApp("customer-returns")}
                  className="hover:text-brand-blue transition"
                >
                  Customer Returns
                </button>
              </li>
              <li>
                <button
                  onClick={() => onOpenApp("supplier-returns")}
                  className="hover:text-brand-blue transition"
                >
                  Supplier Debit Notes
                </button>
              </li>
              <li>
                <button
                  onClick={() => onOpenApp("reports-sales")}
                  className="hover:text-brand-blue transition"
                >
                  Financial & Sales Reports
                </button>
              </li>
              <li>
                <button
                  onClick={() => onOpenApp("users")}
                  className="hover:text-brand-blue transition"
                >
                  Role Management (Cashier/Admin)
                </button>
              </li>
              <li>
                <button
                  onClick={() => onOpenApp("settings")}
                  className="hover:text-brand-blue transition"
                >
                  Pharmacy Settings
                </button>
              </li>
            </ul>
          </div>

          {/* Compliance & Legal */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Compliance
            </h4>
            <ul className="mt-4 space-y-2 text-xs">
              <li>
                <span className="text-slate-500">DRAP Rules Aligned</span>
              </li>
              <li>
                <span className="text-slate-500">FEFO Expiry Rules</span>
              </li>
              <li>
                <span className="text-slate-500">Privacy Policy</span>
              </li>
              <li>
                <span className="text-slate-500">Terms of Service</span>
              </li>
              <li>
                <span className="text-slate-500">Audit Trail Enabled</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between border-t border-slate-200/80 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>
            © {new Date().getFullYear()} MediFlow ERP. All rights reserved. Professional Pharmacy
            Management Suite.
          </p>
          <p className="mt-2 sm:mt-0">Clinical Pharmacy Management Suite · Currency: PKR (Rs.)</p>
        </div>
      </div>
    </footer>
  );
}
