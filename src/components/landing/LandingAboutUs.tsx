import { ShieldCheck, HeartHandshake, Award, Building, CheckCircle2 } from "lucide-react";

export function LandingAboutUs() {
  return (
    <section id="about-us" className="py-20 bg-white border-t border-slate-100">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-12 gap-y-10 gap-x-0 items-center lg:gap-10">
          {/* Left Column: Image/Card Composition */}
          <div className="col-span-12 lg:col-span-5">
            <div className="relative rounded-3xl bg-gradient-to-tr from-sky-50 via-cyan-50/50 to-blue-50 p-8 border border-sky-100 shadow-sm">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-brand-blue text-white shadow-md">
                    <Building className="size-6" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-slate-900">MediFlow Healthcare</h4>
                    <p className="text-xs text-slate-500">Pharmacy ERP Systems · Est. 2024</p>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pt-2">
                  Built specifically to address the stringent regulatory demands of community
                  drugstores, hospital dispensaries, and retail pharmacy chains across Pakistan and
                  emerging healthcare markets.
                </p>

                <div className="pt-4 border-t border-sky-200/60 grid grid-cols-2 gap-4">
                  <div className="rounded-xl bg-white/80 p-3 shadow-2xs">
                    <p className="text-xl font-bold text-brand-blue font-serif">100%</p>
                    <p className="text-[11px] font-medium text-slate-600">
                      DRAP Regulatory Alignment
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/80 p-3 shadow-2xs">
                    <p className="text-xl font-bold text-emerald-600 font-serif">FEFO</p>
                    <p className="text-[11px] font-medium text-slate-600">
                      Zero Expired Dispensing
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Mission and Principles */}
          <div className="col-span-12 lg:col-span-7 space-y-6">
            <div>
              <span className="rounded-full bg-brand-blue/10 px-3.5 py-1 text-xs font-bold text-brand-blue uppercase tracking-wider">
                About MediFlow ERP
              </span>
              <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                Designed for Pharmacists, Trusted by Healthcare Providers
              </h2>
            </div>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              MediFlow bridges the critical gap between traditional point-of-sale cash registers and
              enterprise hospital ERPs. We provide pharmacists with intelligent tools to automate
              batch expiry rotation, verify distributor deliveries via OCR, and serve patients
              accurately and quickly.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="size-5 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Strict FEFO Batch Rotation</h4>
                  <p className="text-[11px] text-slate-500">
                    First-Expiry-First-Out dispensing is enforced automatically at counter checkout.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <CheckCircle2 className="size-5 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Separate Staff Clearances</h4>
                  <p className="text-[11px] text-slate-500">
                    Dedicated portals for Administrator / Chief Pharmacist and Cashier POS
                    Operators.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <CheckCircle2 className="size-5 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Distributor Reconciliation</h4>
                  <p className="text-[11px] text-slate-500">
                    Automated purchase order cross-referencing against incoming supplier delivery
                    notes.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <CheckCircle2 className="size-5 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Thermal & Standard Invoicing</h4>
                  <p className="text-[11px] text-slate-500">
                    Instant generation of 80mm thermal counter slips and formal A4 hospital
                    receipts.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
