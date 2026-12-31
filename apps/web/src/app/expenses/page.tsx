"use client";
import { useCopy } from "@/lib/use-copy";
import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Expense,
  ExpenseCategory,
  EXPENSE_CATEGORY_LABELS,
  Farm,
  calculateExpenseTotal,
  calculateCategoryBreakdown,
} from "@gebere/shared";
import { apiClient } from "@/lib/api-client";
import { useApp } from "@/context/AppContext";
import { platformTranslations } from "@/lib/i18n";
import {
  Plus,
  CheckCircle2,
  AlertCircle,
  Sprout
} from "lucide-react";

export default function FarmExpensesPage() {
  const copy = useCopy();
  const { language } = useApp();
  const t = platformTranslations[language];
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [selectedFarm, setSelectedFarm] = useState<string>("All");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [isAdding, setIsAdding] = useState(false);

  // New expense form
  const [farmId, setFarmId] = useState("");
  const [season, setSeason] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("fertilizer");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [date] = useState(new Date().toISOString().split("T")[0]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [loadState,setLoadState] = useState<"loading"|"error"|"ready">("loading");
  const [saving,setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([apiClient.getFarms(true),apiClient.getExpenses()]).then(([records,entries]) => {
      if (!active) return;
      setFarms(records);
      if (records.length === 1) setFarmId(records[0].id);
      setExpenses(entries);
      setLoadState("ready");
    }).catch(() => { if (active) setLoadState("error"); });
    return () => {active=false;};
  }, []);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!farmId) {
      setErrorMsg("Please select or register a farm profile before recording an expense.");
      setStatusMsg(null);
      return;
    }
    if (!season.trim()) { setErrorMsg("Enter the season and year"); return; }
    if (!description.trim()) {
      setErrorMsg("Please enter an expense description (e.g. Urea fertilizer, Certified wheat seed).");
      setStatusMsg(null);
      return;
    }
    const numAmount = parseFloat(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setErrorMsg("Please enter a valid expense amount in ETB greater than zero.");
      setStatusMsg(null);
      return;
    }

    try {
      setSaving(true);
      const created = await apiClient.createExpense({
        farmId,
        season,
        category,
        description,
        amount: numAmount,
        currency: "ETB",
        date,
      });

      setExpenses((prev) => [created, ...prev]);
      setDescription("");
      setAmount("");
      setIsAdding(false);
      setErrorMsg(null);
      setStatusMsg("Expense logged successfully!");
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save expense.");
      setStatusMsg(null);
    } finally { setSaving(false); }
  };

  const filteredExpenses = expenses.filter((item) => {
    const matchFarm = selectedFarm === "All" || item.farmId === selectedFarm;
    const matchCat = selectedCategory === "All" || item.category === selectedCategory;
    return matchFarm && matchCat;
  });

  const totalETB = calculateExpenseTotal(filteredExpenses);
  const breakdown = calculateCategoryBreakdown(filteredExpenses);

  if (loadState === "loading") return <p role="status">{t.actions.loading}</p>;
  if (loadState === "error") return <div role="alert"><p>{copy("Could not load expenses.")}</p><button className="rounded-xl bg-[#174c38] px-4 text-white" onClick={()=>window.location.reload()}>{copy("Retry Connection")}</button></div>;
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#1A1A2E] tracking-tight">
            {t.finance.expensesTitle}
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            {t.finance.expensesSubtitle}
          </p>
        </div>

        <button
          disabled={!farms.length} onClick={() => setIsAdding(!isAdding)}
          className="inline-flex items-center gap-2 bg-[#2D6A4F] hover:bg-[#1B4332] text-white font-semibold px-4 py-2.5 rounded-xl text-xs transition-all shadow-sm self-start sm:self-auto disabled:hidden"
        >
          <Plus className="h-4 w-4" />
          <span>{isAdding ? t.actions.cancel : t.finance.addExpense}</span>
        </button>
      </div>

      {statusMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-[#1B4332] text-xs font-semibold p-3.5 rounded-xl flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="h-4 w-4 text-[#2D6A4F]" />
          <span>{copy(statusMsg)}</span>
        </div>
      )}

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-800 text-xs font-semibold p-3.5 rounded-xl flex items-center gap-2 animate-fade-in">
          <AlertCircle className="h-4 w-4 text-red-600" />
          <span>{copy(errorMsg)}</span>
        </div>
      )}

      {farms.length > 1 && <label className="flex flex-wrap items-center gap-3">{copy("Farm")}
        <select value={selectedFarm} onChange={e=>setSelectedFarm(e.target.value)} className="rounded-xl border px-3">
          <option value="All">{copy("All farms")}</option>
          {farms.map(farm=><option key={farm.id} value={farm.id}>{farm.name}</option>)}
        </select>
      </label>}
      {/* Empty State Banner if no farms exist */}
      {farms.length === 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-amber-100 rounded-xl text-amber-800 shrink-0 mt-0.5">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-950">{copy("No Farm Profile Registered")}</h3>
              <p className="text-xs text-amber-900/80 mt-0.5">
                {copy("Every input expense must be linked to a registered farm parcel. Please create your farm profile first.")}
              </p>
            </div>
          </div>
          <Link
            href="/farms"
            className="inline-flex items-center gap-1.5 bg-[#2D6A4F] hover:bg-[#1B4332] text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow-sm shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>{copy("Register Farm Profile")}</span>
          </Link>
        </div>
      )}

      {/* Add Expense Form Card */}
      {isAdding && (
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E5DFD3] shadow-md space-y-5 animate-fade-in">
          <h2 className="text-base font-bold text-gray-900">
            {copy("Record Input Expenditure")}
          </h2>

          <form onSubmit={handleAddExpense} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="expense-farmId" className="text-sm font-semibold text-gray-700">{copy("Farm")}</label>
              {farms.length === 0 ? (
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center justify-between">
                  <span>{copy("No farm registered")}</span>
                  <Link href="/farms" className="text-[#2D6A4F] font-bold hover:underline">
                    {copy("Add Farm →")}
                  </Link>
                </div>
              ) : (
                <select
                  id="expense-farmId" value={farmId}
                  onChange={(e) => setFarmId(e.target.value)}
                  className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                >
                  <option value="" disabled>{copy("Choose a farm")}</option>
                  {farms.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="expense-category" className="text-sm font-semibold text-gray-700">{copy("Category")}</label>
              <select
                id="expense-category" value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
              >
                {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>{copy(label)}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="expense-season" className="text-sm font-semibold text-gray-700">{copy("Season")}</label>
              <input
                type="text"
                id="expense-season" value={season}
                onChange={(e) => setSeason(e.target.value)}
                required placeholder={copy("Enter the season and year")}
                className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="expense-description" className="text-sm font-semibold text-gray-700">{copy("Description")}</label>
              <input
                type="text"
                id="expense-description" value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={copy("e.g. 50kg NPSB Bag from Bishoftu Farmers Cooperative Union")}
                className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="expense-amount" className="text-sm font-semibold text-gray-700">{copy("Amount (ETB)")}</label>
              <input
                type="number"
                step="0.01"
                min="0.01" inputMode="decimal"
                id="expense-amount" value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={copy("e.g. 4200")}
                className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                required
              />
            </div>

            <div className="md:col-span-3 flex flex-wrap justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-gray-600 hover:bg-gray-100"
              >
                {copy("Cancel")}
              </button>
              <button
                type="submit" disabled={saving || !farmId}
                className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#2D6A4F] text-white hover:bg-[#1B4332] shadow-sm"
              >
                {copy("Save Expenditure")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Top Aggregation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl shadow-sm border border-[#E5DFD3] p-5">
          <span className="text-xs font-semibold text-gray-500 block">{copy("Total Expenditure")}</span>
          <div className="text-2xl sm:text-3xl font-extrabold text-[#1A1A2E] mt-1">
            {copy("ETB")} {totalETB.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
          <span className="text-[10px] text-gray-400 mt-1 block">
            {filteredExpenses.length} {copy("expenses recorded")}
          </span>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-[#E5DFD3] p-5">
          <span className="text-xs font-semibold text-gray-500 block">{copy("Top Cost Center")}</span>
          <div className="text-2xl sm:text-3xl font-extrabold text-[#8B5E3C] mt-1">
            {copy(breakdown.length > 0 ? breakdown[0].label : "None")}
          </div>
          <span className="text-[10px] text-gray-400 mt-1 block">
            {copy(breakdown.length > 0 ? `${breakdown[0].percentage.toFixed(1)}% ${copy("of total seasonal spend")}` : "No expense data")}
          </span>
        </div>

      </div>

      {/* Expenses Table Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-[#E5DFD3] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-gray-900">
            {copy("Logged Input Expenditures")}
          </h2>

          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
            <label htmlFor="expense-filter" className="text-sm text-gray-700">{copy("Category")}</label>
            <select
              id="expense-filter" value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="min-w-0 max-w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-2.5 py-1 text-xs text-gray-800 focus:outline-none"
            >
              <option value="All">{copy("All Categories")}</option>
              {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, l]) => (
                <option key={k} value={k}>{copy(l)}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-gray-500 font-semibold">
                <th className="pb-3 pl-1">{copy("Date")}</th>
                <th className="pb-3">{copy("Category")}</th>
                <th className="pb-3">{copy("Description")}</th>
                <th className="pb-3 text-right pr-2">{copy("Amount (ETB)")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredExpenses.map((exp) => (
                <tr key={exp.id} className="hover:bg-gray-50/60 transition-colors">
                  <td className="py-3 pl-1 text-gray-600 font-medium">{exp.date}</td>
                  <td className="py-3">
                    <span className="bg-[#F5F0E8] text-[#1B4332] px-2.5 py-1 rounded-md text-[11px] font-semibold border border-[#E5DFD3]">
                      {copy(EXPENSE_CATEGORY_LABELS[exp.category] || exp.category)}
                    </span>
                  </td>
                  <td className="py-3 text-gray-800 font-medium">{exp.description}</td>
                  <td className="py-3 text-right pr-2 font-bold text-gray-900">
                    {copy("ETB")} {exp.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
