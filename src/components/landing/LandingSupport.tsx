import {
  Headphones,
  Mail,
  Phone,
  Clock,
  FileCheck,
  ShieldAlert,
  MessageSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export function LandingSupport() {
  return (
    <section id="support" className="py-20 bg-slate-50/60 border-t border-slate-200/80">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="rounded-full bg-cyan-500/10 px-3.5 py-1 text-xs font-bold text-cyan-700 uppercase tracking-wider">
            Pharmacy Support & Inquiries
          </span>
          <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Dedicated Healthcare Support & Compliance Desk
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-600">
            Have questions regarding DRAP licensing guidelines, data migration, or terminal setup?
            Our pharmacy technical team is available 24/7.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-3">
          {/* Card 1: Live Phone Hotline */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs hover:shadow-card transition-all">
            <div className="flex size-11 items-center justify-center rounded-xl bg-sky-soft text-brand-blue">
              <Phone className="size-5" />
            </div>
            <h3 className="mt-4 text-sm font-bold text-slate-900">24/7 Pharmacist Hotline</h3>
            <p className="mt-1 text-xs text-slate-500">
              Urgent operational or counter POS assistance
            </p>
            <p className="mt-3 text-sm font-semibold text-brand-blue">+92 (042) 3588-4421</p>
            <p className="text-[11px] text-slate-400">Available 24 hours · Toll-Free</p>
          </div>

          {/* Card 2: Email Support */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs hover:shadow-card transition-all">
            <div className="flex size-11 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <Mail className="size-5" />
            </div>
            <h3 className="mt-4 text-sm font-bold text-slate-900">Technical Desk</h3>
            <p className="mt-1 text-xs text-slate-500">
              Hardware pairing, thermal printers, scanner config
            </p>
            <p className="mt-3 text-sm font-semibold text-slate-800">support@mediflow.pk</p>
            <p className="text-[11px] text-slate-400">Average response time: &lt; 15 mins</p>
          </div>

          {/* Card 3: Regulatory Compliance */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs hover:shadow-card transition-all">
            <div className="flex size-11 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <FileCheck className="size-5" />
            </div>
            <h3 className="mt-4 text-sm font-bold text-slate-900">DRAP Compliance Advisory</h3>
            <p className="mt-1 text-xs text-slate-500">
              Batch documentation & narcotic audit records
            </p>
            <p className="mt-3 text-sm font-semibold text-slate-800">compliance@mediflow.pk</p>
            <p className="text-[11px] text-slate-400">DRAP Audit-ready templates</p>
          </div>
        </div>
      </div>
    </section>
  );
}
