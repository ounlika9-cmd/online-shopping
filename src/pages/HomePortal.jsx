import React from 'react';
import {
  ShieldCheck,
  Lock,
  Store,
  Plus,
  LogIn,
  BellRing,
  FileText,
  Landmark,
  Link2,
} from 'lucide-react';
import { KhmerLogo } from '../components/KhmerLogo';

export function HomePortal({ onNavigateSeller }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F6F4F0]">
      <div className="h-1.5 w-full khmer-border-strip" />

      <header className="bg-gradient-to-r from-[#FF5000] via-[#FF6000] to-[#EA580C] text-white shadow-lg">
        <div className="max-w-5xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <KhmerLogo subtitle="ប្រព័ន្ធលក់ទំនិញឯកជន ការពារទិន្នន័យ 100%" />
          <button
            type="button"
            onClick={() => onNavigateSeller('login')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-300 text-xs sm:text-sm font-extrabold shadow cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>ចូលគណនីអ្នកលក់</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-10 space-y-8">
        {/* Private Single-Seller Hero */}
        <section className="rounded-3xl bg-gradient-to-br from-stone-900 via-stone-900 to-[#7C2D12] text-white p-6 sm:p-10 shadow-2xl">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold mb-4">
              <ShieldCheck className="w-4 h-4" />
              Zero-Knowledge E2EE · ទិន្នន័យឯកជន 100%
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight">
              កម្មវិធីលក់ទំនិញឯកជន សម្រាប់តែម្ចាស់អាជីវកម្មនីមួយៗប៉ុណ្ណោះ
            </h1>

            <p className="mt-4 text-sm sm:text-base text-stone-300 leading-relaxed">
              រាល់ទិន្នន័យទាំងអស់របស់អ្នក — <strong>ឈ្មោះអាជីវកម្ម, ស្តុកទំនិញ, ឈ្មោះអតិថិជន, លេខទូរស័ព្ទ, វិក្កយបត្រ និងកុងធនាគារ</strong> — ត្រូវបានអ៊ីនគ្រីបដោយសោរសម្ងាត់ផ្ទាល់ខ្លួនរបស់អ្នកមុននឹងរក្សាទុក។{' '}
              <span className="text-amber-300 font-bold">
                សូម្បីតែអ្នកបង្កើតកម្មវិធីក៏មិនអាចមើលឃើញទិន្នន័យរបស់អ្នកឡើយ!
              </span>
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigateSeller('register')}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-[#FF5000] hover:bg-[#EA580C] text-white text-sm font-extrabold shadow-lg cursor-pointer transition"
              >
                <Plus className="w-4 h-4" />
                <span>បង្កើតគណនីហាងឯកជនថ្មី</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateSeller('login')}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-sm font-extrabold cursor-pointer transition"
              >
                <Lock className="w-4 h-4 text-amber-300" />
                <span>ចូលគណនីហាងរបស់ខ្ញុំ</span>
              </button>
            </div>
          </div>
        </section>

        {/* How it works privately */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-5 border border-stone-200 shadow-xs space-y-2">
            <div className="w-10 h-10 rounded-xl bg-orange-100 text-[#FF5000] flex items-center justify-center">
              <Store className="w-5 h-5" />
            </div>
            <h3 className="font-extrabold text-sm text-stone-900">
              ១. បង្កើតហាងផ្ទាល់ខ្លួន
            </h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              កំណត់ឈ្មោះអាជីវកម្ម, កូដហាង, ស្តុកទំនិញ និងពាក្យសម្ងាត់ផ្ទាល់ខ្លួនរបស់អ្នក។
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-stone-200 shadow-xs space-y-2">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Link2 className="w-5 h-5" />
            </div>
            <h3 className="font-extrabold text-sm text-stone-900">
              ២. ផ្ញើលីងឯកជនឱ្យភ្ញៀវ
            </h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              មានតែអ្នកទិញដែលទទួលបានលីងហាងរបស់អ្នកប៉ុណ្ណោះ ទើបអាចចូលមើល និងកម្មង់ទំនិញបាន។
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-stone-200 shadow-xs space-y-2">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
              <BellRing className="w-5 h-5" />
            </div>
            <h3 className="font-extrabold text-sm text-stone-900">
              ៣. កណ្តឹង & វិក្កយបត្រអូតូ
            </h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              ពេលភ្ញៀវកម្មង់ លោតកណ្តឹងភ្លាមៗ ហើយបង្កើតវិក្កយបត្រអ៊ីនគ្រីបសម្រាប់តែអ្នកលក់អាន។
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-stone-200 shadow-xs space-y-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Landmark className="w-5 h-5" />
            </div>
            <h3 className="font-extrabold text-sm text-stone-900">
              ៤. ផ្ញើវិក្កយបត្រ & កុងធនាគារ
            </h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              ចុចផ្ញើវិក្កយបត្រភ្ជាប់កុងធនាគារ និង KHQR ទៅឱ្យអតិថិជនបាញ់ប្រាក់ដោយសុវត្ថិភាព។
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
